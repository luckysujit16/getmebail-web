// Case requests: a client tells us the area of law, the city and the court, and the GetMeBail team calls them.
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { AuthError } from "./appAuth";
import { pool } from "./db";
import { feeForArea, PRACTICE_AREAS } from "./lawyers";
import { paged } from "./adminData";
import { ensureSchema } from "./schema";
import { listLawyers, toLawyer } from "./data";
import type { Lawyer } from "./lawyers";
import { rankScore } from "./commission";
import { getConsultationFee } from "./settings";
import { myReviews, rememberShownLawyers, type MyReview } from "./reviews";
import { progressFor, syncFlows, type Progress } from "./caseflow/flow";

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

/**
 * How the client wants to go ahead once a lawyer is assigned:
 *  - getmebail: GetMeBail manages the case from start to end (pays 2x the aggregator fee)
 *  - personal:  the client deals with the lawyer directly (pays 1x the aggregator fee)
 */
export const HANDLING = {
  getmebail: { label: "Complete the case through GetMeBail", multiplier: 2 },
  personal: { label: "Handle the case personally", multiplier: 1 },
} as const;
export type Handling = keyof typeof HANDLING;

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
  /** Set by the admin after the call. null until then. */
  budget: number | null;
  budgetRange: number | null;
  budgetMin: number | null;
  budgetMax: number | null;
  /** True once the admin has assigned a lawyer. Who it is stays hidden from the client until they pay. */
  lawyerAssigned: boolean;
  /** 1x aggregator fee for the assigned lawyer (their case fee x their aggregator service charge %), frozen at assignment. */
  aggregatorFee: number | null;
  handling: Handling | null;
  /** What the client actually paid: 1x or 2x the aggregator fee. */
  aggregatorPaid: number | null;
  aggregatorPaymentStatus: "unpaid" | "paid";
  status: EnquiryStatus;
  createdAt: string;
  /** Case progress after the aggregator fee is paid (see lib/caseflow/flow.ts). */
  progress?: Progress | null;
};

function budgetRange(budget: unknown, range: unknown) {
  if (budget == null) return { budget: null, budgetRange: null, budgetMin: null, budgetMax: null };
  const b = Number(budget);
  const r = Number(range ?? 0);
  return { budget: b, budgetRange: r, budgetMin: Math.max(0, b - r), budgetMax: b + r };
}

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
  ...budgetRange(r.budget, r.budget_range),
  lawyerAssigned: !!r.lawyer_id,
  aggregatorFee: r.aggregator_fee == null ? null : Number(r.aggregator_fee),
  handling: r.handling ?? null,
  aggregatorPaid: r.aggregator_paid == null ? null : Number(r.aggregator_paid),
  aggregatorPaymentStatus: r.aggregator_payment_status ?? "unpaid",
  status: r.status,
  createdAt: new Date(r.created_at).toISOString(),
});

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export async function listEnquiries(clientId: number): Promise<Enquiry[]> {
  await ensureSchema();
  await syncFlows({ clientId });
  const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM enquiries WHERE client_id = ? ORDER BY created_at DESC", [clientId]);
  const list = rows.map(toEnquiry);
  const progress = await progressFor("client", list.filter((e) => e.aggregatorPaymentStatus === "paid").map((e) => e.id));
  return list.map((e) => ({ ...e, progress: progress.get(e.id) ?? null }));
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

/**
 * 1x aggregator fee for a lawyer on a request: their case fee for the request's area of law
 * x their aggregator service charge %, in whole rupees.
 */
export const aggregatorFeeFor = (l: Pick<Lawyer, "fee" | "areaFees" | "commission">, area?: string | null) =>
  Math.round((feeForArea(l, area) * l.commission) / 100);

async function ownEnquiryRow(clientId: number, id: number): Promise<RowDataPacket> {
  await ensureSchema();
  const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM enquiries WHERE id = ? AND client_id = ?", [id, clientId]);
  if (!rows[0]) throw new AuthError("Request not found.", 404);
  return rows[0];
}

/**
 * The client pays the aggregator fee to see the lawyer our team assigned: 2x if GetMeBail manages the whole case,
 * 1x if they'll handle it personally. Simulated until a payment gateway is added.
 */
export async function payAggregatorFee(clientId: number, id: number, handling: unknown): Promise<Enquiry> {
  const row = await ownEnquiryRow(clientId, id);
  if (!row.lawyer_id || row.aggregator_fee == null) throw new AuthError("Our team hasn't assigned a lawyer yet.", 409);
  if (row.aggregator_payment_status === "paid") return toEnquiry(row);
  if (typeof handling !== "string" || !Object.hasOwn(HANDLING, handling)) {
    throw new AuthError("Choose whether GetMeBail should handle your case or you'll handle it personally.");
  }
  const amount = Number(row.aggregator_fee) * HANDLING[handling as Handling].multiplier;
  await pool.query(
    `UPDATE enquiries SET handling = ?, aggregator_paid = ?, aggregator_payment_status = 'paid', aggregator_paid_at = NOW()
      WHERE id = ? AND aggregator_payment_status = 'unpaid'`,
    [handling, amount, id],
  );
  // The client can now review this lawyer.
  await rememberShownLawyers(id, [row.lawyer_id]);
  // Starts the case flow (Vakalatnama for GetMeBail cases, date updates for direct deals) and alerts the lawyer.
  await syncFlows({ enquiryId: id });
  return toEnquiry(await ownEnquiryRow(clientId, id));
}

/** The assigned lawyer with their mobile number. Only after the client has paid the aggregator fee. */
export async function assignedLawyer(
  clientId: number,
  id: number,
): Promise<{ enquiry: Enquiry; lawyer: (Lawyer & { phone: string; myReview: MyReview | null }) | null }> {
  const row = await ownEnquiryRow(clientId, id);
  const enquiry = toEnquiry(row);
  if (!row.lawyer_id) throw new AuthError("Our team hasn't assigned a lawyer yet.", 409);
  if (row.aggregator_payment_status !== "paid") throw new AuthError("Pay the aggregator fee to see your lawyer.", 402);
  const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM lawyers WHERE id = ?", [row.lawyer_id]);
  if (!rows[0]) return { enquiry, lawyer: null };
  const l = toLawyer(rows[0]);
  const reviews = await myReviews(clientId, id);
  return { enquiry, lawyer: { ...l, phone: rows[0].phone ?? "", myReview: reviews.get(l.id) ?? null } };
}

// ---------- Admin ----------

const ADMIN_SELECT = `SELECT e.*, c.name client_name, c.phone client_phone, c.email client_email,
                             l.name lawyer_name, l.phone lawyer_phone
                        FROM enquiries e
                        LEFT JOIN clients c ON c.id = e.client_id
                        LEFT JOIN lawyers l ON l.id = e.lawyer_id`;

const toAdminEnquiry = (r: RowDataPacket) => ({
  ...toEnquiry(r),
  lawyerId: (r.lawyer_id ?? null) as string | null,
  lawyerName: (r.lawyer_name ?? "") as string,
  lawyerPhone: (r.lawyer_phone ?? "") as string,
  clientName: (r.client_name ?? "") as string,
  clientPhone: (r.client_phone ?? "") as string,
  clientEmail: (r.client_email ?? "") as string,
});
export type AdminEnquiry = ReturnType<typeof toAdminEnquiry>;

export async function listEnquiriesAdmin(status: string, page = 1) {
  await ensureSchema();
  const ok = (ENQUIRY_STATUSES as readonly string[]).includes(status);
  const where = ok ? "WHERE e.status = ?" : "";
  return paged(`SELECT COUNT(*) n FROM enquiries e ${where}`, `${ADMIN_SELECT} ${where} ORDER BY e.created_at DESC`, ok ? [status] : [], page, toAdminEnquiry);
}

export async function getEnquiryAdmin(id: number): Promise<AdminEnquiry | null> {
  await ensureSchema();
  const [rows] = await pool.query<RowDataPacket[]>(`${ADMIN_SELECT} WHERE e.id = ?`, [id]);
  return rows[0] ? toAdminEnquiry(rows[0]) : null;
}

/** areaFee = the lawyer's case fee for this request's area of law. */
export type Candidate = Lawyer & { phone: string; areaFee: number; aggregatorFee: number; inBudget: boolean };

/** Minimum client star rating the admin can filter by when assigning. */
export const MIN_RATINGS = [4.5, 4, 3.5, 3] as const;

/**
 * All lawyers the admin can assign to a request: active, in the request's city and area of law,
 * ranked by ranking score (aggregator service charge, client reviews, experience; see lib/commission.ts).
 * Filters: withinBudget = case fee inside the client's budget range; minRating = at least this many stars
 * from client reviews (lawyers with no reviews are left out when a minimum is set).
 * The currently assigned lawyer is always included, even if a filter would hide them.
 */
export async function candidateLawyers(
  e: Enquiry & { lawyerId?: string | null },
  filter: { withinBudget: boolean; minRating: number },
): Promise<Candidate[]> {
  const city = e.city.trim().toLowerCase();
  const area = e.practiceArea.startsWith("Other") ? undefined : e.practiceArea;
  const all = (await listLawyers({ area })).filter((l) => l.city.trim().toLowerCase() === city);
  const feeOf = (l: Lawyer) => feeForArea(l, area);
  const inBudget = (l: Lawyer) => e.budgetMin == null || e.budgetMax == null || (feeOf(l) >= e.budgetMin && feeOf(l) <= e.budgetMax);
  const list = all
    .filter((l) => (!filter.withinBudget || inBudget(l)) && (!filter.minRating || (l.reviews > 0 && l.rating >= filter.minRating)))
    .sort((a, b) => rankScore(b) - rankScore(a));
  const current = e.lawyerId ? all.find((l) => l.id === e.lawyerId) : undefined;
  if (current && !list.some((l) => l.id === current.id)) list.push(current);
  const phones = new Map<string, string>();
  if (list.length) {
    const [rows] = await pool.query<RowDataPacket[]>("SELECT id, phone FROM lawyers WHERE id IN (?)", [list.map((l) => l.id)]);
    rows.forEach((r) => phones.set(r.id, r.phone ?? ""));
  }
  return list.map((l) => ({
    ...l,
    phone: phones.get(l.id) ?? "",
    areaFee: feeOf(l),
    aggregatorFee: aggregatorFeeFor(l, area),
    inBudget: inBudget(l),
  }));
}

/**
 * Assign a lawyer to a request. Freezes the 1x aggregator fee and moves the request to "lawyer assigned",
 * which the client sees in the app. Can be changed until the client pays.
 */
export async function assignLawyer(id: number, lawyerId: string): Promise<{ lawyerName: string; aggregatorFee: number }> {
  await ensureSchema();
  const [er] = await pool.query<RowDataPacket[]>(
    "SELECT payment_status, aggregator_payment_status, practice_area FROM enquiries WHERE id = ?",
    [id],
  );
  if (!er[0]) throw new Error("Request not found.");
  if (er[0].payment_status !== "paid") throw new Error("The client hasn't paid the consultation fee for this request yet.");
  if (er[0].aggregator_payment_status === "paid") throw new Error("The client has already paid for this lawyer, so it can't be changed.");
  const [lr] = await pool.query<RowDataPacket[]>("SELECT * FROM lawyers WHERE id = ? AND status = 'active'", [lawyerId]);
  if (!lr[0]) throw new Error("That lawyer isn't active.");
  const l = toLawyer(lr[0]);
  // Uses the lawyer's fee for this request's area of law.
  const fee = aggregatorFeeFor(l, er[0].practice_area);
  await pool.query(
    `UPDATE enquiries SET lawyer_id = ?, assigned_at = NOW(), aggregator_fee = ?, handling = NULL, status = 'lawyer_assigned'
      WHERE id = ?`,
    [l.id, fee, id],
  );
  return { lawyerName: l.name, aggregatorFee: fee };
}

/** Admin enters the client's budget and the ± range after the call. Used to filter lawyers when assigning. */
export async function setEnquiryBudget(id: number, budget: number, range: number) {
  await ensureSchema();
  await pool.query("UPDATE enquiries SET budget = ?, budget_range = ? WHERE id = ?", [budget, range, id]);
}

/** "lawyer assigned" is only set by assigning a lawyer, never by hand. */
export async function setEnquiryStatus(id: number, status: EnquiryStatus) {
  if (status === "lawyer_assigned") {
    const [r] = await pool.query<RowDataPacket[]>("SELECT lawyer_id FROM enquiries WHERE id = ?", [id]);
    if (!r[0]?.lawyer_id) throw new Error("Use Assign lawyer to pick a lawyer first.");
  }
  await pool.query("UPDATE enquiries SET status = ? WHERE id = ?", [status, id]);
}

export async function deleteEnquiry(id: number) {
  await pool.query("DELETE FROM enquiries WHERE id = ?", [id]);
}

/** For the dashboard and the "new request" alert in the admin panel. */
export async function countNewEnquiries() {
  await ensureSchema();
  const [[r]] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) total, SUM(status = 'new' AND payment_status = 'paid') fresh, MAX(CASE WHEN payment_status = 'paid' THEN id END) latest_paid,
            COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN fee END), 0) fees,
            COALESCE(SUM(CASE WHEN aggregator_payment_status = 'paid' THEN aggregator_paid END), 0) aggregator_fees,
            SUM(aggregator_payment_status = 'paid') aggregator_count
       FROM enquiries`,
  );
  return {
    total: Number(r.total),
    fresh: Number(r.fresh ?? 0),
    latestPaidId: Number(r.latest_paid ?? 0),
    fees: Number(r.fees),
    aggregatorFees: Number(r.aggregator_fees),
    aggregatorCount: Number(r.aggregator_count ?? 0),
  };
}

/** A client our team assigned to a lawyer, shown in the lawyer's app once the client has paid the aggregator fee. */
export type LawyerClient = {
  requestId: number;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  practiceArea: string;
  city: string;
  court: string;
  courtName: string;
  details: string;
  // The client's budget and best time to call are for our team only, so they're never sent to the lawyer.
  handling: Handling | null;
  /** The lawyer's case fee for this area of law, and what they receive after the aggregator service charge. */
  caseFee: number;
  youReceive: number;
  assignedAt: string | null;
  paidAt: string | null;
  progress: Progress | null;
};

/**
 * Clients assigned to a lawyer. The client's details are shared only after the client pays the aggregator fee,
 * the same moment the client gets the lawyer's number. `waiting` counts assignments still waiting for that payment.
 */
export async function lawyerClients(lawyerId: string): Promise<{ clients: LawyerClient[]; waiting: number }> {
  await ensureSchema();
  await syncFlows({ lawyerId });
  const [lr] = await pool.query<RowDataPacket[]>("SELECT * FROM lawyers WHERE id = ?", [lawyerId]);
  const lawyer = lr[0] ? toLawyer(lr[0]) : undefined;
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT e.*, c.name client_name, c.phone client_phone, c.email client_email
       FROM enquiries e LEFT JOIN clients c ON c.id = e.client_id
      WHERE e.lawyer_id = ? AND (e.status <> 'closed' OR e.aggregator_payment_status = 'paid')
      ORDER BY COALESCE(e.aggregator_paid_at, e.assigned_at) DESC`,
    [lawyerId],
  );
  const paid = rows.filter((r) => r.aggregator_payment_status === "paid");
  const progress = await progressFor("lawyer", paid.map((r) => r.id as number));
  const clients = paid.map((r): LawyerClient => {
    const e = toEnquiry(r);
    const caseFee = lawyer ? feeForArea(lawyer, e.practiceArea) : 0;
    const pct = lawyer?.commission ?? 0;
    return {
      requestId: e.id,
      clientName: (r.client_name ?? "") as string,
      clientPhone: (r.client_phone ?? "") as string,
      clientEmail: (r.client_email ?? "") as string,
      practiceArea: e.practiceArea,
      city: e.city,
      court: e.court,
      courtName: e.courtName,
      details: e.details,
      handling: e.handling,
      caseFee,
      youReceive: Math.round(caseFee * (1 - pct / 100)),
      assignedAt: r.assigned_at ? new Date(r.assigned_at).toISOString() : null,
      paidAt: r.aggregator_paid_at ? new Date(r.aggregator_paid_at).toISOString() : null,
      progress: progress.get(e.id) ?? null,
    };
  });
  return { clients, waiting: rows.length - paid.length };
}
