// Database queries shared by the website pages and the /api routes (server-side only).
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { pool } from "./db";
import { feeForArea, parseAreaFees, rankedLawyers, type Lawyer } from "./lawyers";
import { splitFee } from "./commission";

// MariaDB (XAMPP) returns JSON columns as text; MySQL 8 returns objects.
const json = (v: unknown): string[] => (typeof v === "string" ? JSON.parse(v) : ((v as string[]) ?? []));

/** DB row -> website Lawyer. `commission` holds the aggregator service charge percent. */
export function toLawyer(r: RowDataPacket): Lawyer {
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
    fee: Number(r.fee),
    areaFees: parseAreaFees(r.area_fees),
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

/** One active lawyer (pending or suspended lawyers are hidden from the website and app). */
export async function findLawyer(id: string): Promise<Lawyer | undefined> {
  const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM lawyers WHERE id = ? AND status = 'active'", [id]);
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

/** One client's cases, newest first. */
export async function listCases(clientId: number): Promise<CaseRecord[]> {
  const [rows] = await pool.query<RowDataPacket[]>(`${CASE_SELECT} WHERE c.client_id = ? ORDER BY c.created_at DESC`, [clientId]);
  return rows.map(toCase);
}

export class NotFoundError extends Error {}

/**
 * Book a case. Payment is simulated until Razorpay is added.
 * The fee and aggregator service charge come from the database, never from the client,
 * and the split is frozen on the case so later rate changes don't affect it.
 */
export async function createCase(input: {
  clientId: number;
  lawyerId: string;
  title: string;
  description?: string;
  /** Area of law of the case. The lawyer's fee for that area is charged. */
  practiceArea?: string;
}): Promise<CaseRecord> {
  const lawyer = await findLawyer(input.lawyerId);
  if (!lawyer) throw new NotFoundError("Lawyer not found");

  const area = input.practiceArea && lawyer.practiceAreas.includes(input.practiceArea) ? input.practiceArea : undefined;
  const split = splitFee(feeForArea(lawyer, area), lawyer.commission);
  const caseNo = `GMB-${Date.now().toString().slice(-8)}`;

  const conn: PoolConnection = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.query<ResultSetHeader>(
      `INSERT INTO cases (case_no, client_id, lawyer_id, title, description, fee, service_charge_pct, service_charge_amount, lawyer_payout, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid')`,
      [caseNo, input.clientId, lawyer.id, input.title.trim(), (input.description ?? "").trim(), split.fee, split.commission, split.platform, split.lawyer],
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

export type LawyerCaseRecord = {
  id: string;
  clientName: string;
  title: string;
  description: string;
  fee: number;
  serviceChargeAmount: number;
  payout: number;
  status: CaseStatus;
  createdAt: string;
};

/** Cases booked with one lawyer, newest first, with what they receive after the aggregator service charge. */
export async function listLawyerCases(lawyerId: string): Promise<LawyerCaseRecord[]> {
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT c.*, cl.name AS client_name FROM cases c JOIN clients cl ON cl.id = c.client_id
      WHERE c.lawyer_id = ? ORDER BY c.created_at DESC`,
    [lawyerId],
  );
  return rows.map((r) => ({
    id: r.case_no,
    clientName: r.client_name,
    title: r.title,
    description: r.description ?? "",
    fee: Number(r.fee),
    serviceChargeAmount: Number(r.service_charge_amount),
    payout: Number(r.lawyer_payout),
    status: r.status,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}
