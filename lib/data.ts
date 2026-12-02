// Database queries shared by the website pages and the /api routes (server-side only).
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { pool } from "./db";
import { rankedLawyers, type Lawyer } from "./lawyers";
import { splitFee } from "./commission";

// MariaDB (XAMPP) returns JSON columns as text; MySQL 8 returns objects.
const json = (v: unknown): string[] => (typeof v === "string" ? JSON.parse(v) : ((v as string[]) ?? []));

/** DB row -> website Lawyer. `commission` holds the aggregator service charge percent. */
function toLawyer(r: RowDataPacket): Lawyer {
  return {
    id: r.id,
    name: r.name,
    title: r.title,
    city: r.city,
    practiceAreas: json(r.practice_areas),
    experience: r.experience_years,
    rating: r.rating,
    reviews: r.reviews,
    casesHandled: r.cases_handled,
    fee: r.fee,
    commission: r.service_charge_pct,
    languages: json(r.languages),
    bio: r.bio ?? "",
    education: r.education ?? "",
    responseTime: r.response_time ?? "",
  };
}

/** Active lawyers ranked by aggregator service charge tier, then rating and experience. */
export async function listLawyers(filter: { q?: string; area?: string } = {}): Promise<Lawyer[]> {
  const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM lawyers WHERE status = 'active'");
  const q = filter.q?.trim().toLowerCase();
  const list = rows
    .map(toLawyer)
    .filter((l) => !filter.area || l.practiceAreas.includes(filter.area))
    .filter((l) => !q || [l.name, l.city, l.title, ...l.practiceAreas].join(" ").toLowerCase().includes(q));
  return rankedLawyers(list);
}

export async function findLawyer(id: string): Promise<Lawyer | undefined> {
  const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM lawyers WHERE id = ?", [id]);
  return rows[0] ? toLawyer(rows[0]) : undefined;
}

export type CaseStatus = "submitted" | "paid" | "lawyer_reviewing" | "in_progress" | "closed" | "cancelled";
export type CaseRecord = {
  id: string;
  lawyerId: string;
  lawyerName: string;
  title: string;
  description: string;
  fee: number;
  status: CaseStatus;
  createdAt: string;
};

const CASE_SELECT = "SELECT c.*, l.name AS lawyer_name FROM cases c JOIN lawyers l ON l.id = c.lawyer_id";
const toCase = (r: RowDataPacket): CaseRecord => ({
  id: r.case_no,
  lawyerId: r.lawyer_id,
  lawyerName: r.lawyer_name,
  title: r.title,
  description: r.description ?? "",
  fee: r.fee,
  status: r.status,
  createdAt: new Date(r.created_at).toISOString(),
});

/** No login yet, so this lists every case. Filter by client once OTP login exists. */
export async function listCases(): Promise<CaseRecord[]> {
  const [rows] = await pool.query<RowDataPacket[]>(`${CASE_SELECT} ORDER BY c.created_at DESC`);
  return rows.map(toCase);
}

export class NotFoundError extends Error {}

/**
 * Book a case. Payment is simulated until Razorpay is added.
 * The fee and aggregator service charge come from the database, never from the client,
 * and the split is frozen on the case so later rate changes don't affect it.
 */
export async function createCase(input: { lawyerId: string; title: string; description?: string }): Promise<CaseRecord> {
  const lawyer = await findLawyer(input.lawyerId);
  if (!lawyer) throw new NotFoundError("Lawyer not found");

  const split = splitFee(lawyer.fee, lawyer.commission);
  const caseNo = `GMB-${Date.now().toString().slice(-8)}`;

  const conn: PoolConnection = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.query<ResultSetHeader>(
      `INSERT INTO cases (case_no, lawyer_id, title, description, fee, service_charge_pct, service_charge_amount, lawyer_payout, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'paid')`,
      [caseNo, lawyer.id, input.title.trim(), (input.description ?? "").trim(), split.fee, split.commission, split.platform, split.lawyer],
    );
    await conn.query("INSERT INTO payments (case_id, amount, provider, status) VALUES (?, ?, 'simulated', 'paid')", [r.insertId, split.fee]);
    await conn.query("INSERT INTO payouts (case_id, lawyer_id, amount) VALUES (?, ?, ?)", [r.insertId, lawyer.id, split.lawyer]);
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }

  const [rows] = await pool.query<RowDataPacket[]>(`${CASE_SELECT} WHERE c.case_no = ?`, [caseNo]);
  return toCase(rows[0]);
}
