// Case requests: a client tells us the area of law, the city and the court, and the GetMeBail team calls them.
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { AuthError } from "./appAuth";
import { pool } from "./db";
import { PRACTICE_AREAS } from "./lawyers";
import { paged } from "./adminData";
import { ensureSchema } from "./schema";
import { getConsultationFee } from "./settings";

export const ENQUIRY_AREAS = [...PRACTICE_AREAS, "Other"] as const;
export const COURTS = [
  "Supreme Court",
  "High Court",
  "District / Civil Court",
  "Sessions Court",
  "Magistrate Court",
  "Family Court",
  "Consumer Commission",
  "Tribunal",
  "Not in court yet",
  "Other",
] as const;
export const CALL_TIMES = {
  morning: "Morning (9 am – 12 pm)",
  afternoon: "Afternoon (12 pm – 4 pm)",
  evening: "Evening (4 pm – 8 pm)",
} as const;
export type CallTime = keyof typeof CALL_TIMES;

export const ENQUIRY_STATUSES = ["new", "contacted", "lawyer_assigned", "closed"] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export type Enquiry = {
  id: number;
  practiceArea: string;
  city: string;
  court: string;
  courtName: string;
  details: string;
  callTime: CallTime | null;
  fee: number;
  paymentStatus: "unpaid" | "paid";
  status: EnquiryStatus;
  createdAt: string;
};

const toEnquiry = (r: RowDataPacket): Enquiry => ({
  id: r.id,
  practiceArea: r.practice_area,
  city: r.city,
  court: r.court,
  courtName: r.court_name ?? "",
  details: r.details ?? "",
  callTime: r.call_time ?? null,
  fee: Number(r.fee ?? 0),
  paymentStatus: r.payment_status ?? "paid",
  status: r.status,
  createdAt: new Date(r.created_at).toISOString(),
});

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export async function listEnquiries(clientId: number): Promise<Enquiry[]> {
  await ensureSchema();
  const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM enquiries WHERE client_id = ? ORDER BY created_at DESC", [clientId]);
  return rows.map(toEnquiry);
}

export async function createEnquiry(clientId: number, body: Record<string, unknown>): Promise<Enquiry> {
  await ensureSchema();
  const practiceArea = text(body.practiceArea, 80);
  const otherArea = text(body.otherArea, 80);
  const city = text(body.city, 80);
  const court = text(body.court, 80);
  const courtName = text(body.courtName, 160);
  const details = text(body.details, 2000);
  const callTime = String(body.callTime ?? "");
  if (!(ENQUIRY_AREAS as readonly string[]).includes(practiceArea)) throw new AuthError("Choose the area of law for your case.");
  if (practiceArea === "Other" && !otherArea) throw new AuthError("Tell us what your case is about.");
  if (city.length < 2) throw new AuthError("Enter the city where your case is.");
  if (!(COURTS as readonly string[]).includes(court)) throw new AuthError("Choose the court where your case is.");
  if (!Object.hasOwn(CALL_TIMES, callTime)) throw new AuthError("Choose when we should call you.");
  const fee = await getConsultationFee();
  const area = practiceArea === "Other" ? `Other: ${otherArea}` : practiceArea;
  const [r] = await pool.query<ResultSetHeader>(
    `INSERT INTO enquiries (client_id, practice_area, city, court, court_name, details, call_time, fee, payment_status, paid_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    // The fee is frozen on the request, so later changes by the admin don't affect it. Free (0) counts as paid.
    [clientId, area, city, court, courtName || null, details || null, callTime, fee, fee > 0 ? "unpaid" : "paid", fee > 0 ? null : new Date()],
  );
  const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM enquiries WHERE id = ?", [r.insertId]);
  return toEnquiry(rows[0]);
}

/**
 * Pay the consultation fee for one of the client's requests.
 * Payment is simulated until a payment gateway (e.g. Razorpay) is added; then this runs after the gateway confirms.
 */
export async function payEnquiry(clientId: number, id: number): Promise<Enquiry> {
  await ensureSchema();
  const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM enquiries WHERE id = ? AND client_id = ?", [id, clientId]);
  if (!rows[0]) throw new AuthError("Request not found.", 404);
  if (rows[0].payment_status !== "paid") {
    await pool.query("UPDATE enquiries SET payment_status = 'paid', paid_at = NOW() WHERE id = ?", [id]);
  }
  const [after] = await pool.query<RowDataPacket[]>("SELECT * FROM enquiries WHERE id = ?", [id]);
  return toEnquiry(after[0]);
}

// ---------- Admin ----------

export async function listEnquiriesAdmin(status: string, page = 1) {
  await ensureSchema();
  const ok = (ENQUIRY_STATUSES as readonly string[]).includes(status);
  const where = ok ? "WHERE e.status = ?" : "";
  return paged(
    `SELECT COUNT(*) n FROM enquiries e ${where}`,
    `SELECT e.*, c.name client_name, c.phone client_phone, c.email client_email
       FROM enquiries e LEFT JOIN clients c ON c.id = e.client_id
      ${where} ORDER BY e.created_at DESC`,
    ok ? [status] : [],
    page,
    (r) => ({ ...toEnquiry(r), clientName: (r.client_name ?? "") as string, clientPhone: (r.client_phone ?? "") as string, clientEmail: (r.client_email ?? "") as string }),
  );
}

export async function setEnquiryStatus(id: number, status: EnquiryStatus) {
  await pool.query("UPDATE enquiries SET status = ? WHERE id = ?", [status, id]);
}

export async function deleteEnquiry(id: number) {
  await pool.query("DELETE FROM enquiries WHERE id = ?", [id]);
}

export async function countNewEnquiries() {
  await ensureSchema();
  const [[r]] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) total, SUM(status = 'new' AND payment_status = 'paid') fresh,
            COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN fee END), 0) fees
       FROM enquiries`,
  );
  return { total: Number(r.total), fresh: Number(r.fresh ?? 0), fees: Number(r.fees) };
}
