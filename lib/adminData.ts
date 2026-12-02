// Admin-only database queries (server-side only).
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { pool } from "./db";
import { MAX_COMMISSION, MIN_COMMISSION } from "./commission";
import { pageSize, type Paged } from "./pagination";

/** Runs COUNT then a LIMIT/OFFSET query, clamping the page to the last one. */
async function paged<T>(countSql: string, rowsSql: string, args: unknown[], page: number, map: (r: RowDataPacket) => T): Promise<Paged<T>> {
  const size = pageSize();
  const [[c]] = await pool.query<RowDataPacket[]>(countSql, args);
  const total = Number(c.n);
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, page), pages);
  const [rows] = await pool.query<RowDataPacket[]>(`${rowsSql} LIMIT ? OFFSET ?`, [...args, size, (current - 1) * size]);
  return { rows: rows.map(map), total, page: current, pageSize: size, pages };
}

export const LAWYER_STATUSES = ["active", "pending", "suspended"] as const;
export const CLIENT_STATUSES = ["active", "suspended"] as const;
export type ClientStatus = (typeof CLIENT_STATUSES)[number];
export const CASE_STATUSES = ["submitted", "paid", "lawyer_reviewing", "in_progress", "closed", "cancelled"] as const;
export type LawyerStatus = (typeof LAWYER_STATUSES)[number];
export type CaseStatus = (typeof CASE_STATUSES)[number];

const json = (v: unknown): string[] => (typeof v === "string" ? JSON.parse(v) : ((v as string[]) ?? []));

export async function getStats() {
  const [[l]] = await pool.query<RowDataPacket[]>(
    "SELECT COUNT(*) total, SUM(status='active') active, SUM(status='pending') pending, SUM(status='suspended') suspended FROM lawyers",
  );
  await ensureClientStatus();
  const [[c]] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) total, SUM(status = 'suspended') suspended FROM clients");
  const [[k]] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) total,
            COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN fee END), 0) fees,
            COALESCE(SUM(CASE WHEN status <> 'cancelled' THEN service_charge_amount END), 0) serviceCharge
       FROM cases`,
  );
  const [[p]] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) n, COALESCE(SUM(amount), 0) amount FROM payouts WHERE status = 'pending'");
  return {
    lawyers: { total: Number(l.total), active: Number(l.active ?? 0), pending: Number(l.pending ?? 0), suspended: Number(l.suspended ?? 0) },
    clients: Number(c.total),
    clientsSuspended: Number(c.suspended ?? 0),
    cases: Number(k.total),
    fees: Number(k.fees),
    serviceCharge: Number(k.serviceCharge),
    pendingPayouts: { count: Number(p.n), amount: Number(p.amount) },
  };
}

// ---------- Lawyers ----------

export type LawyerRow = {
  id: string;
  name: string;
  phone: string;
  email: string;
  title: string;
  city: string;
  practiceAreas: string[];
  experience: number;
  rating: number;
  reviews: number;
  casesHandled: number;
  fee: number;
  serviceCharge: number;
  languages: string[];
  bio: string;
  education: string;
  responseTime: string;
  status: LawyerStatus;
};

const toLawyerRow = (r: RowDataPacket): LawyerRow => ({
  id: r.id,
  name: r.name,
  phone: r.phone ?? "",
  email: r.email ?? "",
  title: r.title,
  city: r.city,
  practiceAreas: json(r.practice_areas),
  experience: r.experience_years,
  rating: r.rating,
  reviews: r.reviews,
  casesHandled: r.cases_handled,
  fee: r.fee,
  serviceCharge: r.service_charge_pct,
  languages: json(r.languages),
  bio: r.bio ?? "",
  education: r.education ?? "",
  responseTime: r.response_time ?? "",
  status: r.status,
});

export async function listLawyersAdmin(filter: { q?: string; status?: string; page?: number }) {
  const where: string[] = [];
  const args: unknown[] = [];
  if (filter.q) {
    where.push("(name LIKE ? OR city LIKE ? OR phone LIKE ? OR email LIKE ?)");
    const like = `%${filter.q}%`;
    args.push(like, like, like, like);
  }
  if (filter.status && (LAWYER_STATUSES as readonly string[]).includes(filter.status)) {
    where.push("status = ?");
    args.push(filter.status);
  }
  const w = where.length ? "WHERE " + where.join(" AND ") : "";
  return paged(`SELECT COUNT(*) n FROM lawyers ${w}`, `SELECT * FROM lawyers ${w} ORDER BY created_at DESC, name`, args, filter.page ?? 1, toLawyerRow);
}

export async function getLawyerRow(id: string) {
  const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM lawyers WHERE id = ?", [id]);
  return rows[0] ? toLawyerRow(rows[0]) : undefined;
}

export type LawyerInput = Omit<LawyerRow, "id">;

/** Checks a lawyer form. Returns an error message, or null when it's fine. */
export function validateLawyer(l: LawyerInput): string | null {
  if (!l.name.trim() || !l.title.trim() || !l.city.trim()) return "Name, title and city are required.";
  if (!l.practiceAreas.length) return "Pick at least one practice area.";
  if (!(l.fee > 0)) return "Case fee must be more than 0.";
  if (!(l.serviceCharge >= MIN_COMMISSION && l.serviceCharge <= MAX_COMMISSION))
    return `Aggregator service charge must be between ${MIN_COMMISSION}% and ${MAX_COMMISSION}%.`;
  if (l.rating < 0 || l.rating > 5) return "Rating must be between 0 and 5.";
  if (!(LAWYER_STATUSES as readonly string[]).includes(l.status)) return "Invalid status.";
  return null;
}

const lawyerValues = (l: LawyerInput) => [
  l.name.trim(),
  l.phone.trim() || null,
  l.email.trim() || null,
  l.title.trim(),
  l.city.trim(),
  JSON.stringify(l.practiceAreas),
  l.experience,
  l.rating,
  l.reviews,
  l.casesHandled,
  l.fee,
  l.serviceCharge,
  JSON.stringify(l.languages),
  l.bio.trim(),
  l.education.trim(),
  l.responseTime.trim(),
  l.status,
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "lawyer";

export async function createLawyer(l: LawyerInput): Promise<string> {
  let id = slug(l.name);
  const [taken] = await pool.query<RowDataPacket[]>("SELECT id FROM lawyers WHERE id = ? OR id LIKE ?", [id, `${id}-%`]);
  if (taken.length) id = `${id}-${taken.length + 1}`;
  await pool.query(
    `INSERT INTO lawyers (id, name, phone, email, title, city, practice_areas, experience_years, rating, reviews, cases_handled,
                          fee, service_charge_pct, languages, bio, education, response_time, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, ...lawyerValues(l)],
  );
  return id;
}

export async function updateLawyer(id: string, l: LawyerInput) {
  await pool.query(
    `UPDATE lawyers SET name=?, phone=?, email=?, title=?, city=?, practice_areas=?, experience_years=?, rating=?, reviews=?,
            cases_handled=?, fee=?, service_charge_pct=?, languages=?, bio=?, education=?, response_time=?, status=?
      WHERE id = ?`,
    [...lawyerValues(l), id],
  );
}

export async function setLawyerStatus(id: string, status: LawyerStatus) {
  await pool.query("UPDATE lawyers SET status = ? WHERE id = ?", [status, id]);
}

// ---------- Clients ----------

// Databases created before client suspension existed have no clients.status column. Add it once, automatically.
let clientStatusReady: Promise<void> | null = null;
function ensureClientStatus() {
  clientStatusReady ??= (async () => {
    const [cols] = await pool.query<RowDataPacket[]>("SHOW COLUMNS FROM clients LIKE 'status'");
    if (!cols.length) {
      await pool.query("ALTER TABLE clients ADD COLUMN status ENUM('active','suspended') NOT NULL DEFAULT 'active' AFTER city");
    }
  })().catch((e) => {
    clientStatusReady = null; // try again next time
    throw e;
  });
  return clientStatusReady;
}

export type ClientRow = { id: number; name: string; phone: string; email: string; city: string; status: ClientStatus; createdAt: string; cases: number };

export async function listClients(q?: string, page = 1, status?: string) {
  await ensureClientStatus();
  const args: unknown[] = [];
  const conds: string[] = [];
  if (q) {
    conds.push("(c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ? OR c.city LIKE ?)");
    const like = `%${q}%`;
    args.push(like, like, like, like);
  }
  if (status && (CLIENT_STATUSES as readonly string[]).includes(status)) {
    conds.push("c.status = ?");
    args.push(status);
  }
  const where = conds.length ? "WHERE " + conds.join(" AND ") : "";
  return paged(
    `SELECT COUNT(*) n FROM clients c ${where}`,
    `SELECT c.*, (SELECT COUNT(*) FROM cases k WHERE k.client_id = c.id) cases FROM clients c ${where} ORDER BY c.created_at DESC`,
    args,
    page,
    (r): ClientRow => ({
      id: r.id,
      name: r.name,
      phone: r.phone,
      email: r.email ?? "",
      city: r.city ?? "",
      status: r.status,
      createdAt: new Date(r.created_at).toISOString(),
      cases: Number(r.cases),
    }),
  );
}

export async function getClient(id: number) {
  await ensureClientStatus();
  const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM clients WHERE id = ?", [id]);
  const r = rows[0];
  return r ? { id: r.id as number, name: r.name as string, phone: r.phone as string, email: (r.email ?? "") as string, city: (r.city ?? "") as string, status: r.status as ClientStatus } : undefined;
}

export type ClientInput = { name: string; phone: string; email: string; city: string; status: ClientStatus };

export function validateClient(c: ClientInput): string | null {
  if (!c.name.trim()) return "Name is required.";
  if (!/^\+?[0-9 ]{10,15}$/.test(c.phone.trim())) return "Enter a valid mobile number (10 to 15 digits).";
  if (c.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email.trim())) return "Enter a valid email or leave it empty.";
  if (!(CLIENT_STATUSES as readonly string[]).includes(c.status)) return "Invalid status.";
  return null;
}

const clientValues = (c: ClientInput) => [c.name.trim(), c.phone.replace(/\s+/g, ""), c.email.trim() || null, c.city.trim() || null, c.status];

export async function createClient(c: ClientInput) {
  await ensureClientStatus();
  const [r] = await pool.query<ResultSetHeader>("INSERT INTO clients (name, phone, email, city, status) VALUES (?, ?, ?, ?, ?)", clientValues(c));
  return r.insertId;
}

export async function updateClient(id: number, c: ClientInput) {
  await ensureClientStatus();
  await pool.query("UPDATE clients SET name=?, phone=?, email=?, city=?, status=? WHERE id = ?", [...clientValues(c), id]);
}

export async function setClientStatus(id: number, status: ClientStatus) {
  await ensureClientStatus();
  await pool.query("UPDATE clients SET status = ? WHERE id = ?", [status, id]);
}

// ---------- Cases ----------

export async function listCasesAdmin(status?: string, page = 1) {
  const ok = Boolean(status && (CASE_STATUSES as readonly string[]).includes(status));
  const where = ok ? "WHERE k.status = ?" : "";
  return paged(
    `SELECT COUNT(*) n FROM cases k ${where}`,
    `SELECT k.*, l.name lawyer_name, c.name client_name
       FROM cases k JOIN lawyers l ON l.id = k.lawyer_id LEFT JOIN clients c ON c.id = k.client_id
      ${where} ORDER BY k.created_at DESC`,
    ok ? [status] : [],
    page,
    (r) => ({
      caseNo: r.case_no as string,
      title: r.title as string,
      lawyerName: r.lawyer_name as string,
      clientName: (r.client_name ?? "") as string,
      fee: Number(r.fee),
      serviceChargePct: Number(r.service_charge_pct),
      serviceChargeAmount: Number(r.service_charge_amount),
      lawyerPayout: Number(r.lawyer_payout),
      status: r.status as CaseStatus,
      createdAt: new Date(r.created_at).toISOString(),
    }),
  );
}

export async function setCaseStatus(caseNo: string, status: CaseStatus) {
  await pool.query("UPDATE cases SET status = ? WHERE case_no = ?", [status, caseNo]);
}
