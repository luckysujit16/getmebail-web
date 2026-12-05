import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { AuthError } from "./appAuth";
import { pool } from "./db";
import { paged } from "./adminData";
import { ensureSchema } from "./schema";

/**
 * Client reviews. A lawyer's star rating and review count are worked out from these, never typed in:
 * rating = average stars of visible reviews (1 decimal), reviews = number of visible reviews.
 *
 * Who can review: a client who paid the lawyer list fee on a case request can rate each lawyer they were shown
 * for that request, once (they can change their stars or comment later). The admin can hide a review but not edit it.
 */

export const REVIEW_STATUSES = ["visible", "hidden"] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export const MAX_COMMENT = 1000;

export type MyReview = { stars: number; comment: string; status: ReviewStatus };

export type PublicReview = { id: number; stars: number; comment: string; clientName: string; createdAt: string };

export type AdminReview = PublicReview & {
  enquiryId: number;
  lawyerId: string;
  lawyerName: string;
  clientId: number;
  clientPhone: string;
  status: ReviewStatus;
};

/** Remember which lawyers a client was shown for a request, so they can review them later even if matches change. */
export async function rememberShownLawyers(enquiryId: number, lawyerIds: string[]): Promise<void> {
  if (!lawyerIds.length) return;
  await ensureSchema();
  await pool.query("INSERT IGNORE INTO enquiry_lawyers (enquiry_id, lawyer_id) VALUES ?", [lawyerIds.map((id) => [enquiryId, id])]);
}

/** The client's own reviews for a request, by lawyer id. */
export async function myReviews(clientId: number, enquiryId: number): Promise<Map<string, MyReview>> {
  await ensureSchema();
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT lawyer_id, stars, comment, status FROM reviews WHERE client_id = ? AND enquiry_id = ?",
    [clientId, enquiryId],
  );
  return new Map(rows.map((r) => [r.lawyer_id as string, { stars: r.stars, comment: r.comment ?? "", status: r.status }]));
}

/** Recalculate a lawyer's rating and review count from visible reviews. Lawyers with no reviews show 0 (new). */
export async function refreshLawyerRating(lawyerId: string): Promise<void> {
  await pool.query(
    `UPDATE lawyers l
       LEFT JOIN (SELECT lawyer_id, ROUND(AVG(stars), 1) AS avg_stars, COUNT(*) AS n
                    FROM reviews WHERE lawyer_id = ? AND status = 'visible' GROUP BY lawyer_id) r ON r.lawyer_id = l.id
        SET l.rating = COALESCE(r.avg_stars, 0), l.reviews = COALESCE(r.n, 0)
      WHERE l.id = ?`,
    [lawyerId, lawyerId],
  );
}

/** Add or change the client's review of a lawyer for one of their requests. */
export async function saveReview(clientId: number, enquiryId: number, input: { lawyerId?: unknown; stars?: unknown; comment?: unknown }) {
  await ensureSchema();
  const lawyerId = String(input.lawyerId ?? "");
  const stars = Number(input.stars);
  const comment = String(input.comment ?? "").trim();
  if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw new AuthError("Choose 1 to 5 stars.");
  if (comment.length > MAX_COMMENT) throw new AuthError(`Keep the comment under ${MAX_COMMENT} characters.`);

  const [own] = await pool.query<RowDataPacket[]>(
    "SELECT list_payment_status FROM enquiries WHERE id = ? AND client_id = ?",
    [enquiryId, clientId],
  );
  if (!own[0]) throw new AuthError("Request not found.", 404);
  if (own[0].list_payment_status !== "paid") throw new AuthError("You can review lawyers after you unlock them.", 403);
  const [shown] = await pool.query<RowDataPacket[]>(
    "SELECT 1 FROM enquiry_lawyers WHERE enquiry_id = ? AND lawyer_id = ?",
    [enquiryId, lawyerId],
  );
  if (!shown[0]) throw new AuthError("You can only review lawyers you were matched with for this request.", 403);

  // Editing keeps a hidden review hidden; the admin decides on that.
  await pool.query(
    `INSERT INTO reviews (enquiry_id, client_id, lawyer_id, stars, comment) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE stars = VALUES(stars), comment = VALUES(comment), updated_at = NOW()`,
    [enquiryId, clientId, lawyerId, stars, comment || null],
  );
  await refreshLawyerRating(lawyerId);
  const [l] = await pool.query<RowDataPacket[]>("SELECT rating, reviews FROM lawyers WHERE id = ?", [lawyerId]);
  return { stars, comment, rating: Number(l[0]?.rating ?? 0), reviews: Number(l[0]?.reviews ?? 0) };
}

const firstName = (name: string | null) => (name ?? "").trim().split(/\s+/)[0] || "Client";

/** Latest visible reviews of a lawyer for their public profile. Only the client's first name is shown. */
export async function publicReviews(lawyerId: string, limit = 20): Promise<PublicReview[]> {
  await ensureSchema();
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT r.id, r.stars, r.comment, r.created_at, c.name
       FROM reviews r LEFT JOIN clients c ON c.id = r.client_id
      WHERE r.lawyer_id = ? AND r.status = 'visible'
      ORDER BY r.created_at DESC LIMIT ?`,
    [lawyerId, limit],
  );
  return rows.map((r) => ({
    id: r.id,
    stars: r.stars,
    comment: r.comment ?? "",
    clientName: firstName(r.name),
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

// ---------- Admin ----------

export async function listReviewsAdmin(status: string, lawyerId: string, page = 1) {
  await ensureSchema();
  const conds: string[] = [];
  const args: unknown[] = [];
  if ((REVIEW_STATUSES as readonly string[]).includes(status)) {
    conds.push("r.status = ?");
    args.push(status);
  }
  if (lawyerId) {
    conds.push("r.lawyer_id = ?");
    args.push(lawyerId);
  }
  const where = conds.length ? `WHERE ${conds.join(" AND ")}` : "";
  return paged<AdminReview>(
    `SELECT COUNT(*) AS n FROM reviews r ${where}`,
    `SELECT r.*, l.name AS lawyer_name, c.name AS client_name, c.phone AS client_phone
       FROM reviews r LEFT JOIN lawyers l ON l.id = r.lawyer_id LEFT JOIN clients c ON c.id = r.client_id
       ${where} ORDER BY r.created_at DESC`,
    args,
    page,
    (r) => ({
      id: r.id,
      enquiryId: r.enquiry_id,
      lawyerId: r.lawyer_id,
      lawyerName: r.lawyer_name ?? r.lawyer_id,
      clientId: r.client_id,
      clientName: r.client_name ?? "",
      clientPhone: r.client_phone ?? "",
      stars: r.stars,
      comment: r.comment ?? "",
      status: r.status,
      createdAt: new Date(r.created_at).toISOString(),
    }),
  );
}

/** Hide or show a review. The lawyer's rating is recalculated straight away. */
export async function setReviewStatus(id: number, status: ReviewStatus): Promise<{ lawyerName: string }> {
  await ensureSchema();
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT r.lawyer_id, l.name FROM reviews r LEFT JOIN lawyers l ON l.id = r.lawyer_id WHERE r.id = ?",
    [id],
  );
  if (!rows[0]) throw new Error("Review not found.");
  const [res] = await pool.query<ResultSetHeader>("UPDATE reviews SET status = ? WHERE id = ?", [status, id]);
  if (res.affectedRows) await refreshLawyerRating(rows[0].lawyer_id);
  return { lawyerName: rows[0].name ?? "the lawyer" };
}

