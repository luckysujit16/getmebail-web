// What happens after the client pays the aggregator fee.
//
// Through GetMeBail (mode "getmebail"):
//   1. vakalatnama  Lawyer sends the Vakalatnama (our format + lawyer details). Client signs with Aadhaar eSign.
//   2. application  Lawyer uploads the application draft. Client reads it, asks for changes or approves it.
//   3. dates        Lawyer sets the filing date and hearing date. Client pays the rest of the case fee (case fee minus the
//                   aggregator fee already paid), held in escrow.
//   4. hearing      On the hearing date the lawyer reports what happened: bail granted / rejected / next date / not done.
//   closed          Granted = +1 win, rejected = +1 loss (internal only). Case is archived; escrow can be released.
//
// Dealing directly with the lawyer (mode "direct"): starts at "dates". The lawyer still reports dates and results,
// so we keep their statistics. If they don't, they're asked on sign-in and can dismiss the alert with a reason.
import type { RowDataPacket } from "mysql2/promise";
import { AuthError } from "../appAuth";
import { pool } from "../db";
import { feeForArea, parseAreaFees } from "../lawyers";
import { ensureSchema } from "../schema";
import { esignProvider, providerById } from "./esign";
import { caseFileInfo, saveCaseFile, signedFileUrl, readCaseFile, type CaseFile } from "./files";
import { notify } from "./notify";
import { vakalatnamaPdf, type Signature, type VakalatnamaDetails, type VakalatnamaInput } from "./vakalatnama";

export type Mode = "getmebail" | "direct";
export type Stage = "vakalatnama" | "application" | "dates" | "hearing" | "closed";
export type EscrowStatus = "none" | "due" | "held" | "release_due" | "released" | "refunded";

export const STAGE_LABEL: Record<Stage, string> = {
  vakalatnama: "Vakalatnama",
  application: "Application draft",
  dates: "Filing and hearing dates",
  hearing: "Hearing",
  closed: "Closed",
};

export const ESCROW_LABEL: Record<EscrowStatus, string> = {
  none: "Not due yet",
  due: "Waiting for client payment",
  held: "Held in escrow",
  release_due: "Ready to release to lawyer",
  released: "Released to lawyer",
  refunded: "Refunded to client",
};

/** Why a hearing didn't go ahead, or why a next date was given. */
export const REASONS = {
  judge_absent: "Judge absent",
  pp_absent: "PP absent",
  io_absent: "IO absent",
  say_not_filed: "Say not filed",
  court_busy: "Court was busy",
  other: "Any other",
} as const;
export type Reason = keyof typeof REASONS;

export const OUTCOME_LABEL = { granted: "Bail granted", rejected: "Bail rejected", next_date: "Next date given" } as const;

// ---------- Dates (India time) ----------

/** Today's date and the time now in India, e.g. { date: "2026-12-09", time: "18:30" }. */
export function istNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour") === "24" ? "00" : get("hour")}:${get("minute")}` };
}

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function validDate(v: unknown, label: string): string {
  const s = String(v ?? "").trim();
  if (!DATE_RE.test(s) || Number.isNaN(new Date(`${s}T00:00:00Z`).getTime()) || new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) !== s) {
    throw new AuthError(`Choose the ${label}.`);
  }
  return s;
}

function validTime(v: unknown, label: string): string {
  const s = String(v ?? "").trim();
  if (!TIME_RE.test(s)) throw new AuthError(`Choose the ${label} time.`);
  return s;
}

/** "Mon, 15 Dec 2026, 10:30 am" */
export function formatDateTime(date: string, time?: string | null) {
  const d = new Date(`${date}T00:00:00Z`);
  const day = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  if (!time) return day;
  const [h, m] = time.split(":").map(Number);
  return `${day}, ${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

const nowIstText = () => {
  const n = istNow();
  return formatDateTime(n.date, n.time);
};

// ---------- Loading ----------

type FlowRow = RowDataPacket & {
  enquiry_id: number;
  lawyer_id: string;
  client_id: number;
  mode: Mode;
  stage: Stage;
};

const BASE = `SELECT f.*, e.aggregator_fee, e.practice_area, e.city, e.court, e.court_name, e.details, e.handling, e.aggregator_paid_at,
                     c.name client_name, c.phone client_phone, c.email client_email,
                     l.name lawyer_name, l.phone lawyer_phone, l.email lawyer_email, l.title lawyer_title, l.city lawyer_city,
                     l.bar_council_no, l.fee lawyer_fee, l.area_fees lawyer_area_fees, l.service_charge_pct
                FROM case_flows f
                JOIN enquiries e ON e.id = f.enquiry_id
                LEFT JOIN clients c ON c.id = f.client_id
                LEFT JOIN lawyers l ON l.id = f.lawyer_id`;

/**
 * Makes sure every paid request has its case flow row. Runs on reads, so requests paid before this feature existed
 * get one too. Safe to repeat.
 */
export async function syncFlows(where: { clientId?: number; lawyerId?: string; enquiryId?: number } = {}) {
  await ensureSchema();
  const cond = ["e.aggregator_payment_status = 'paid'", "e.lawyer_id IS NOT NULL", "f.enquiry_id IS NULL"];
  const args: unknown[] = [];
  if (where.clientId != null) (cond.push("e.client_id = ?"), args.push(where.clientId));
  if (where.lawyerId != null) (cond.push("e.lawyer_id = ?"), args.push(where.lawyerId));
  if (where.enquiryId != null) (cond.push("e.id = ?"), args.push(where.enquiryId));
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT e.id, e.client_id, e.lawyer_id, e.handling FROM enquiries e LEFT JOIN case_flows f ON f.enquiry_id = e.id WHERE ${cond.join(" AND ")}`,
    args,
  );
  for (const r of rows) {
    const mode: Mode = r.handling === "personal" ? "direct" : "getmebail";
    await pool.query(
      "INSERT IGNORE INTO case_flows (enquiry_id, lawyer_id, client_id, mode, stage) VALUES (?, ?, ?, ?, ?)",
      [r.id, r.lawyer_id, r.client_id, mode, mode === "direct" ? "dates" : "vakalatnama"],
    );
    if (mode === "getmebail") {
      await event(r.id, "system", "Client chose to go ahead through GetMeBail.");
      await notify({ role: "lawyer", userRef: r.lawyer_id }, r.id, "New GetMeBail case", `Request #${r.id}: send the Vakalatnama to your client to get started.`);
    } else {
      await event(r.id, "system", "Client chose to deal with the lawyer directly.");
      await notify(
        { role: "lawyer", userRef: r.lawyer_id },
        r.id,
        "New client",
        `Request #${r.id}: please update the filing and hearing dates, and the result, in the app.`,
      );
    }
  }
}

async function flowRow(enquiryId: number): Promise<FlowRow | undefined> {
  await syncFlows({ enquiryId });
  const [rows] = await pool.query<FlowRow[]>(`${BASE} WHERE f.enquiry_id = ?`, [enquiryId]);
  return rows[0];
}

async function clientFlowRow(clientId: number, enquiryId: number) {
  const f = await flowRow(enquiryId);
  if (!f || f.client_id !== clientId) throw new AuthError("Case not found.", 404);
  return f;
}

async function lawyerFlowRow(lawyerId: string, enquiryId: number) {
  const f = await flowRow(enquiryId);
  if (!f || f.lawyer_id !== lawyerId) throw new AuthError("Case not found.", 404);
  return f;
}

async function event(enquiryId: number, actor: "client" | "lawyer" | "admin" | "system", text: string) {
  await pool.query("INSERT INTO case_events (enquiry_id, actor, text) VALUES (?, ?, ?)", [enquiryId, actor, text.slice(0, 500)]);
}

// ---------- The view sent to the app ----------

export type FileLink = CaseFile & { url: string };
export type CaseDate = {
  id: number;
  kind: "filing" | "hearing";
  date: string;
  time: string | null;
  label: string;
  status: "scheduled" | "done" | "not_done" | "replaced";
  outcome: keyof typeof OUTCOME_LABEL | null;
  reason: Reason | null;
  reasonLabel: string | null;
  reasonText: string | null;
  updatedAt: string | null;
};
export type Draft = {
  id: number;
  version: number;
  note: string;
  status: "pending" | "changes_requested" | "approved";
  clientComment: string;
  reviewedAt: string | null;
  createdAt: string;
  file: FileLink | null;
};

export type FlowView = {
  enquiryId: number;
  mode: Mode;
  stage: Stage;
  stageLabel: string;
  practiceArea: string;
  city: string;
  court: string;
  courtName: string;
  details: string;
  client: { name: string; phone: string; email: string };
  lawyer: { id: string; name: string; phone: string; title: string };
  vakalatnama: {
    status: "not_sent" | "sent" | "signed" | "failed";
    details: VakalatnamaDetails | null;
    sentAt: string | null;
    signedAt: string | null;
    signerName: string | null;
    provider: string | null;
    file: FileLink | null;
    signedFile: FileLink | null;
  };
  drafts: Draft[];
  filingDate: string | null;
  dates: CaseDate[];
  /** The hearing that is scheduled now, if any. */
  nextHearing: CaseDate | null;
  /** The hearing the lawyer must report on now (its date has come), if any. */
  hearingToUpdate: CaseDate | null;
  payment: {
    /** The lawyer's full case fee. */
    caseFee: number | null;
    /** 1x aggregator fee, deducted from the case fee. */
    aggregatorPaid: number;
    /** What the client pays now into escrow: caseFee - aggregatorPaid. */
    amountDue: number | null;
    escrowStatus: EscrowStatus;
    escrowLabel: string;
    paidAt: string | null;
    lawyerPayout?: number | null;
  };
  outcome: "granted" | "rejected" | null;
  closedAt: string | null;
  events: { actor: string; text: string; createdAt: string }[];
};

/** What the client still owes: the case fee minus the 1x aggregator fee (even if they paid 2x for GetMeBail handling). Never below 0. */
export const remainingDue = (caseFee: number | null | undefined, aggregatorPaid: number | null | undefined) =>
  caseFee == null ? null : Math.max(0, Number(caseFee) - Number(aggregatorPaid ?? 0));

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

async function link(origin: string, id: number | null | undefined): Promise<FileLink | null> {
  const f = await caseFileInfo(id);
  return f ? { ...f, url: signedFileUrl(origin, f.id) } : null;
}

function toCaseDate(r: RowDataPacket): CaseDate {
  return {
    id: r.id,
    kind: r.kind,
    date: r.date,
    time: r.time ?? null,
    label: formatDateTime(r.date, r.time),
    status: r.status,
    outcome: r.outcome ?? null,
    reason: r.reason ?? null,
    reasonLabel: r.reason ? (REASONS[r.reason as Reason] ?? r.reason) : null,
    reasonText: r.reason_text ?? null,
    updatedAt: iso(r.updated_at),
  };
}

async function buildView(f: FlowRow, origin: string, forRole: "client" | "lawyer" | "admin"): Promise<FlowView> {
  if (f.vk_status === "sent") await refreshSigning(f);
  const [[fresh], [draftRows], [dateRows], [events]] = await Promise.all([
    pool.query<FlowRow[]>(`${BASE} WHERE f.enquiry_id = ?`, [f.enquiry_id]),
    pool.query<RowDataPacket[]>("SELECT * FROM case_drafts WHERE enquiry_id = ? ORDER BY version DESC", [f.enquiry_id]),
    pool.query<RowDataPacket[]>("SELECT * FROM case_dates WHERE enquiry_id = ? AND status <> 'replaced' ORDER BY date, time, id", [f.enquiry_id]),
    pool.query<RowDataPacket[]>("SELECT actor, text, created_at FROM case_events WHERE enquiry_id = ? ORDER BY created_at DESC, id DESC LIMIT 100", [
      f.enquiry_id,
    ]),
  ]);
  const r = fresh[0] ?? f;
  const drafts: Draft[] = [];
  for (const d of draftRows) {
    drafts.push({
      id: d.id,
      version: d.version,
      note: d.note ?? "",
      status: d.status,
      clientComment: d.client_comment ?? "",
      reviewedAt: iso(d.reviewed_at),
      createdAt: iso(d.created_at)!,
      file: await link(origin, d.file_id),
    });
  }
  const dates = dateRows.map(toCaseDate);
  const today = istNow().date;
  const nextHearing = dates.find((d) => d.kind === "hearing" && d.status === "scheduled") ?? null;
  let details: VakalatnamaDetails | null = null;
  try {
    details = r.vk_details ? JSON.parse(r.vk_details) : null;
  } catch {
    details = null;
  }
  const stage = r.stage as Stage;
  return {
    enquiryId: r.enquiry_id,
    mode: r.mode,
    stage,
    stageLabel: STAGE_LABEL[stage],
    practiceArea: r.practice_area,
    city: r.city,
    court: r.court,
    courtName: r.court_name ?? "",
    details: r.details ?? "",
    client: { name: r.client_name ?? "", phone: r.client_phone ?? "", email: r.client_email ?? "" },
    lawyer: { id: r.lawyer_id, name: r.lawyer_name ?? "", phone: r.lawyer_phone ?? "", title: r.lawyer_title ?? "" },
    vakalatnama: {
      status: r.vk_status,
      details,
      sentAt: iso(r.vk_sent_at),
      signedAt: iso(r.vk_signed_at),
      signerName: r.vk_signer_name ?? null,
      provider: r.vk_provider ?? null,
      file: await link(origin, r.vk_file_id),
      signedFile: await link(origin, r.vk_signed_file_id),
    },
    drafts,
    filingDate: r.filing_date ?? null,
    dates,
    nextHearing,
    hearingToUpdate: nextHearing && nextHearing.date <= today && stage === "hearing" ? nextHearing : null,
    payment: {
      caseFee: r.case_fee ?? null,
      aggregatorPaid: Number(r.aggregator_fee ?? 0),
      amountDue: remainingDue(r.case_fee, r.aggregator_fee),
      escrowStatus: r.escrow_status,
      escrowLabel: ESCROW_LABEL[r.escrow_status as EscrowStatus],
      paidAt: iso(r.escrow_paid_at),
      ...(forRole !== "client" ? { lawyerPayout: r.lawyer_payout ?? null } : {}),
    },
    outcome: r.outcome ?? null,
    closedAt: iso(r.closed_at),
    events: events.map((e) => ({ actor: e.actor, text: e.text, createdAt: iso(e.created_at)! })),
  };
}

export async function flowForClient(clientId: number, enquiryId: number, origin: string) {
  return buildView(await clientFlowRow(clientId, enquiryId), origin, "client");
}

export async function flowForLawyer(lawyerId: string, enquiryId: number, origin: string) {
  return buildView(await lawyerFlowRow(lawyerId, enquiryId), origin, "lawyer");
}

export async function flowForAdmin(enquiryId: number, origin: string) {
  const f = await flowRow(enquiryId);
  return f ? buildView(f, origin, "admin") : null;
}

// ---------- Short progress for lists (My Cases, My Clients) ----------

export type Progress = {
  mode: Mode;
  stage: Stage;
  stageLabel: string;
  nextHearing: string | null;
  outcome: "granted" | "rejected" | null;
  archived: boolean;
  /** What this person needs to do now, if anything. */
  action: string | null;
};

export async function progressFor(role: "client" | "lawyer", ids: number[]): Promise<Map<number, Progress>> {
  const out = new Map<number, Progress>();
  if (!ids.length) return out;
  const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM case_flows WHERE enquiry_id IN (?)", [ids]);
  const [hearings] = await pool.query<RowDataPacket[]>(
    "SELECT enquiry_id, date, time FROM case_dates WHERE enquiry_id IN (?) AND kind = 'hearing' AND status = 'scheduled'",
    [ids],
  );
  const [pending] = await pool.query<RowDataPacket[]>(
    "SELECT enquiry_id, status FROM case_drafts d WHERE enquiry_id IN (?) AND version = (SELECT MAX(version) FROM case_drafts WHERE enquiry_id = d.enquiry_id)",
    [ids],
  );
  const today = istNow().date;
  for (const f of rows) {
    const h = hearings.find((x) => x.enquiry_id === f.enquiry_id);
    const draft = pending.find((x) => x.enquiry_id === f.enquiry_id)?.status as string | undefined;
    let action: string | null = null;
    if (role === "client") {
      if (f.stage === "vakalatnama" && f.vk_status === "sent") action = "Sign your Vakalatnama";
      else if (f.stage === "application" && draft === "pending") action = "Review your application draft";
      else if (f.escrow_status === "due" && f.stage !== "closed") action = "Pay the remaining case fee";
    } else {
      if (f.stage === "vakalatnama" && f.vk_status !== "sent") action = "Send the Vakalatnama";
      else if (f.stage === "application" && (!draft || draft === "changes_requested")) action = draft ? "Client asked for changes" : "Upload the application draft";
      else if (f.stage === "dates") action = "Add filing and hearing dates";
      else if (f.stage === "hearing" && h && h.date <= today) action = "Update the hearing result";
    }
    out.set(f.enquiry_id, {
      mode: f.mode,
      stage: f.stage,
      stageLabel: STAGE_LABEL[f.stage as Stage],
      nextHearing: h ? formatDateTime(h.date, h.time) : null,
      outcome: f.outcome ?? null,
      archived: f.stage === "closed",
      action,
    });
  }
  return out;
}

// ---------- Step 1: Vakalatnama ----------

const istLongDate = () =>
  new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

function vkInput(f: FlowRow, details: VakalatnamaDetails, date: string): VakalatnamaInput {
  return {
    ...details,
    requestId: f.enquiry_id,
    court: f.court,
    courtName: f.court_name ?? "",
    city: f.city,
    practiceArea: f.practice_area,
    client: { name: f.client_name ?? "", phone: f.client_phone ?? "" },
    lawyer: {
      name: f.lawyer_name ?? "",
      title: f.lawyer_title ?? "Advocate",
      barCouncilNo: f.bar_council_no ?? "",
      phone: f.lawyer_phone ?? "",
      email: f.lawyer_email ?? "",
      city: f.lawyer_city ?? "",
    },
    date,
  };
}

const text = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/** Lawyer taps "Send Vakalatnama": we fill our format with their details, and send it to the client for Aadhaar eSign. */
export async function sendVakalatnama(lawyerId: string, enquiryId: number, body: Record<string, unknown>, origin: string) {
  const f = await lawyerFlowRow(lawyerId, enquiryId);
  if (f.mode !== "getmebail") throw new AuthError("This client deals with you directly, so no Vakalatnama is sent through GetMeBail.");
  if (f.vk_status === "signed") throw new AuthError("The client has already signed the Vakalatnama.");
  if (!f.bar_council_no) throw new AuthError("Your Bar Council number is missing. Ask GetMeBail support to add it before sending the Vakalatnama.");
  const details: VakalatnamaDetails = {
    caseNumber: text(body.caseNumber, 80),
    policeStation: text(body.policeStation, 120),
    clientRole: text(body.clientRole, 60) || "Applicant / Accused",
    opposingParty: text(body.opposingParty, 120) || "State",
  };
  const date = istLongDate();
  const pdf = vakalatnamaPdf(vkInput(f, details, date));
  const fileId = await saveCaseFile(enquiryId, "vakalatnama", `Vakalatnama-${enquiryId}.pdf`, "application/pdf", pdf);
  const provider = esignProvider();
  const { ref, signUrl } = await provider.start({
    pdf,
    fileName: `Vakalatnama-${enquiryId}.pdf`,
    signer: { name: f.client_name ?? "", phone: f.client_phone ?? "", email: f.client_email ?? "" },
    reference: `GMB-${enquiryId}`,
    origin,
  });
  await pool.query(
    `UPDATE case_flows SET vk_status = 'sent', vk_details = ?, vk_file_id = ?, vk_provider = ?, vk_provider_ref = ?, vk_sign_url = ?, vk_sent_at = NOW()
      WHERE enquiry_id = ?`,
    [JSON.stringify({ ...details, date }), fileId, provider.id, ref, signUrl, enquiryId],
  );
  await event(enquiryId, "lawyer", f.vk_status === "sent" ? "Lawyer sent the Vakalatnama again." : "Lawyer sent the Vakalatnama for Aadhaar eSign.");
  await notify(
    { role: "client", userRef: f.client_id },
    enquiryId,
    "Sign your Vakalatnama",
    `${f.lawyer_name} sent your Vakalatnama. Open your case and sign it with Aadhaar eSign.`,
  );
  return flowForLawyer(lawyerId, enquiryId, origin);
}

/** Client taps "Sign with Aadhaar": returns the provider's signing link. */
export async function signingLink(clientId: number, enquiryId: number) {
  const f = await clientFlowRow(clientId, enquiryId);
  if (f.vk_status === "signed") throw new AuthError("You've already signed the Vakalatnama.");
  if (f.vk_status !== "sent" || !f.vk_sign_url) throw new AuthError("Your lawyer hasn't sent the Vakalatnama yet.");
  return { url: f.vk_sign_url as string, provider: f.vk_provider as string };
}

/** Asks a real provider whether the document is signed yet (the mock completes itself). */
async function refreshSigning(f: RowDataPacket) {
  const p = providerById(f.vk_provider);
  if (!p || p.id === "mock" || !f.vk_provider_ref) return;
  try {
    const s = await p.fetchSigned(f.vk_provider_ref);
    if (s.status === "signed") await completeSigning(f.vk_provider_ref, { signerName: s.signerName, pdf: s.pdf });
    if (s.status === "failed") await pool.query("UPDATE case_flows SET vk_status = 'failed' WHERE enquiry_id = ?", [f.enquiry_id]);
  } catch (e) {
    console.warn("[GetMeBail eSign] status check failed", e);
  }
}

/**
 * Marks the Vakalatnama signed: saves the signed PDF (from the provider, or our own copy with the signature block
 * for the test provider), moves the case to the application step and alerts the lawyer.
 */
export async function completeSigning(ref: string, input: { signerName?: string; pdf?: Buffer }) {
  await ensureSchema();
  const [rows] = await pool.query<FlowRow[]>(`${BASE} WHERE f.vk_provider_ref = ?`, [ref]);
  const f = rows[0];
  if (!f) throw new AuthError("Signing request not found.", 404);
  if (f.vk_status === "signed") return f.enquiry_id;
  const signerName = text(input.signerName, 160) || (f.client_name ?? "Client");
  let pdf = input.pdf;
  if (!pdf) {
    let details: VakalatnamaDetails & { date?: string };
    try {
      details = JSON.parse(f.vk_details ?? "{}");
    } catch {
      details = { caseNumber: "", policeStation: "", clientRole: "Applicant / Accused", opposingParty: "State" };
    }
    const sig: Signature = { signerName, signedAt: nowIstText(), reference: ref, provider: providerById(f.vk_provider)?.label ?? f.vk_provider ?? "" };
    pdf = vakalatnamaPdf(vkInput(f, details, details.date ?? istLongDate()), sig);
  }
  const fileId = await saveCaseFile(f.enquiry_id, "vakalatnama_signed", `Vakalatnama-${f.enquiry_id}-signed.pdf`, "application/pdf", pdf);
  await pool.query(
    `UPDATE case_flows SET vk_status = 'signed', vk_signed_file_id = ?, vk_signer_name = ?, vk_signed_at = NOW(), stage = 'application'
      WHERE enquiry_id = ? AND vk_status <> 'signed'`,
    [fileId, signerName, f.enquiry_id],
  );
  await event(f.enquiry_id, "client", `Client signed the Vakalatnama with Aadhaar eSign (${signerName}).`);
  await notify(
    { role: "lawyer", userRef: f.lawyer_id },
    f.enquiry_id,
    "Vakalatnama signed",
    `${f.client_name} signed the Vakalatnama for request #${f.enquiry_id}. Upload the application draft next.`,
  );
  return f.enquiry_id;
}

// ---------- Step 2: Application draft ----------

export async function uploadDraft(lawyerId: string, enquiryId: number, file: { name: string; mime: string; data: Buffer }, note: string, origin: string) {
  const f = await lawyerFlowRow(lawyerId, enquiryId);
  if (f.mode !== "getmebail") throw new AuthError("Application drafts are only shared for cases through GetMeBail.");
  if (f.vk_status !== "signed") throw new AuthError("The client needs to sign the Vakalatnama first.");
  if (f.stage !== "application") throw new AuthError("The application is already approved.");
  const [[last]] = await pool.query<RowDataPacket[]>("SELECT MAX(version) v FROM case_drafts WHERE enquiry_id = ?", [enquiryId]);
  const version = Number(last?.v ?? 0) + 1;
  const fileId = await saveCaseFile(enquiryId, "application", file.name, file.mime, file.data);
  // A new upload replaces any draft still waiting for review.
  await pool.query("UPDATE case_drafts SET status = 'changes_requested' WHERE enquiry_id = ? AND status = 'pending'", [enquiryId]);
  await pool.query("INSERT INTO case_drafts (enquiry_id, version, file_id, note) VALUES (?, ?, ?, ?)", [enquiryId, version, fileId, text(note, 1000) || null]);
  await event(enquiryId, "lawyer", `Lawyer uploaded application draft v${version}.`);
  await notify(
    { role: "client", userRef: f.client_id },
    enquiryId,
    "Application draft ready",
    `${f.lawyer_name} uploaded your application draft (version ${version}). Please read it and approve it or ask for changes.`,
  );
  return flowForLawyer(lawyerId, enquiryId, origin);
}

export async function reviewDraft(clientId: number, enquiryId: number, body: Record<string, unknown>, origin: string) {
  const f = await clientFlowRow(clientId, enquiryId);
  const [[d]] = await pool.query<RowDataPacket[]>(
    "SELECT * FROM case_drafts WHERE enquiry_id = ? ORDER BY version DESC LIMIT 1",
    [enquiryId],
  );
  if (!d || Number(body.draftId) !== d.id) throw new AuthError("This draft has been replaced. Pull down to refresh.");
  if (d.status !== "pending") throw new AuthError("You've already reviewed this draft.");
  const approve = body.approve === true;
  const comment = text(body.comment, 2000);
  if (!approve && comment.length < 3) throw new AuthError("Tell your lawyer what to change.");
  await pool.query("UPDATE case_drafts SET status = ?, client_comment = ?, reviewed_at = NOW() WHERE id = ?", [
    approve ? "approved" : "changes_requested",
    comment || null,
    d.id,
  ]);
  if (approve) {
    await pool.query("UPDATE case_flows SET stage = 'dates' WHERE enquiry_id = ? AND stage = 'application'", [enquiryId]);
    await event(enquiryId, "client", `Client approved application draft v${d.version}.`);
    await notify(
      { role: "lawyer", userRef: f.lawyer_id },
      enquiryId,
      "Application approved",
      `${f.client_name} approved the application for request #${enquiryId}. Add the filing date and hearing date next.`,
    );
  } else {
    await event(enquiryId, "client", `Client asked for changes to draft v${d.version}: ${comment}`);
    await notify({ role: "lawyer", userRef: f.lawyer_id }, enquiryId, "Changes requested", `${f.client_name} asked for changes: ${comment}`);
  }
  return flowForClient(clientId, enquiryId, origin);
}

// ---------- Step 3: Filing and hearing dates, remaining fee into escrow ----------

/**
 * Lawyer sets (or changes) the filing date and the next hearing date and time.
 * The first time, the case fee is frozen and the client is asked to pay the rest of it (case fee minus the aggregator fee
 * already paid) into escrow (GetMeBail cases).
 */
export async function setDates(lawyerId: string, enquiryId: number, body: Record<string, unknown>, origin: string) {
  const f = await lawyerFlowRow(lawyerId, enquiryId);
  if (f.stage === "closed") throw new AuthError("This case is closed.");
  if (f.stage === "vakalatnama" || f.stage === "application") throw new AuthError("The client needs to approve the application first.");
  const today = istNow().date;
  const filingDate = body.filingDate ? validDate(body.filingDate, "filing date") : null;
  const hearingDate = validDate(body.hearingDate, "hearing date");
  const hearingTime = validTime(body.hearingTime, "hearing");
  if (hearingDate < today) throw new AuthError("The hearing date can't be in the past.");
  if (hearingDate > addDays(today, 730)) throw new AuthError("The hearing date is too far ahead.");
  if (filingDate && (filingDate < addDays(today, -365) || filingDate > addDays(today, 365))) throw new AuthError("Check the filing date.");
  if (filingDate && filingDate > hearingDate) throw new AuthError("The filing date should be on or before the hearing date.");

  const changes: string[] = [];
  if (filingDate && filingDate !== f.filing_date) {
    await pool.query("UPDATE case_dates SET status = 'replaced' WHERE enquiry_id = ? AND kind = 'filing' AND status = 'scheduled'", [enquiryId]);
    await pool.query("INSERT INTO case_dates (enquiry_id, kind, date, status) VALUES (?, 'filing', ?, 'scheduled')", [enquiryId, filingDate]);
    await pool.query("UPDATE case_flows SET filing_date = ? WHERE enquiry_id = ?", [filingDate, enquiryId]);
    changes.push(`filing date ${formatDateTime(filingDate)}`);
  }
  const [[current]] = await pool.query<RowDataPacket[]>(
    "SELECT * FROM case_dates WHERE enquiry_id = ? AND kind = 'hearing' AND status = 'scheduled' ORDER BY id DESC LIMIT 1",
    [enquiryId],
  );
  if (!current || current.date !== hearingDate || current.time !== hearingTime) {
    if (current) await pool.query("UPDATE case_dates SET status = 'replaced' WHERE id = ?", [current.id]);
    await pool.query("INSERT INTO case_dates (enquiry_id, kind, date, time, status) VALUES (?, 'hearing', ?, ?, 'scheduled')", [
      enquiryId,
      hearingDate,
      hearingTime,
    ]);
    changes.push(`hearing ${formatDateTime(hearingDate, hearingTime)}`);
  }
  if (!changes.length) return flowForLawyer(lawyerId, enquiryId, origin);

  let due: number | null = null;
  if (f.stage === "dates") {
    // First dates: freeze the fee and ask the client to pay the rest of it (minus the aggregator fee) into escrow.
    const fee = feeForArea({ fee: Number(f.lawyer_fee ?? 0), areaFees: parseAreaFees(f.lawyer_area_fees) }, f.practice_area);
    const payout = Math.round(fee * (1 - Number(f.service_charge_pct ?? 5) / 100));
    due = f.mode === "getmebail" ? remainingDue(fee, f.aggregator_fee) : null;
    // Nothing left to pay (aggregator fee already covers the case fee): treat it as held straight away.
    const escrow = f.mode !== "getmebail" ? "none" : due === 0 ? "held" : "due";
    await pool.query(
      `UPDATE case_flows SET stage = 'hearing', case_fee = ?, lawyer_payout = ?, escrow_status = ?, escrow_paid_at = ${escrow === "held" ? "NOW()" : "NULL"}
        WHERE enquiry_id = ?`,
      [fee, payout, escrow, enquiryId],
    );
  }
  await event(enquiryId, "lawyer", `Lawyer ${f.stage === "dates" ? "added" : "updated"} ${changes.join(" and ")}.`);
  await notify(
    { role: "client", userRef: f.client_id },
    enquiryId,
    f.stage === "dates" ? "Dates added to your case" : "Your case dates changed",
    `${changes.join(" and ")[0].toUpperCase()}${changes.join(" and ").slice(1)}.${
      f.stage === "dates" && f.mode === "getmebail" && due
        ? ` Please pay the remaining case fee of Rs. ${due} to GetMeBail (your aggregator fee is already deducted). We hold it safely until your result.`
        : ""
    }`,
  );
  return flowForLawyer(lawyerId, enquiryId, origin);
}

/** Client pays the rest of the case fee (minus the aggregator fee already paid), held in escrow until the result. Simulated until Razorpay. */
export async function payEscrow(clientId: number, enquiryId: number, origin: string) {
  const f = await clientFlowRow(clientId, enquiryId);
  if (f.mode !== "getmebail") throw new AuthError("This case is handled directly with your lawyer.");
  if (f.escrow_status !== "due") {
    if (f.escrow_status === "none") throw new AuthError("Your lawyer hasn't set the hearing date yet.");
    return flowForClient(clientId, enquiryId, origin);
  }
  await pool.query("UPDATE case_flows SET escrow_status = 'held', escrow_paid_at = NOW() WHERE enquiry_id = ? AND escrow_status = 'due'", [enquiryId]);
  await event(enquiryId, "client", `Client paid the remaining case fee (Rs. ${remainingDue(f.case_fee, f.aggregator_fee)}) into escrow.`);
  await notify(
    { role: "lawyer", userRef: f.lawyer_id },
    enquiryId,
    "Case fee secured",
    `${f.client_name} paid the remaining case fee for request #${enquiryId}. GetMeBail holds it until you update the result.`,
  );
  return flowForClient(clientId, enquiryId, origin);
}

// ---------- Step 4: Hearing result ----------

/**
 * On (or after) the hearing date the lawyer reports what happened.
 *   done = true:  outcome granted | rejected | next_date (next_date needs a reason and the next date)
 *   done = false: hearing not done, needs a reason and the next date
 * Granted / rejected close and archive the case and add an internal win / loss point.
 */
export async function updateHearing(lawyerId: string, enquiryId: number, body: Record<string, unknown>, origin: string) {
  const f = await lawyerFlowRow(lawyerId, enquiryId);
  if (f.stage !== "hearing") throw new AuthError(f.stage === "closed" ? "This case is closed." : "Add the hearing date first.");
  const [[h]] = await pool.query<RowDataPacket[]>(
    "SELECT * FROM case_dates WHERE enquiry_id = ? AND kind = 'hearing' AND status = 'scheduled' ORDER BY id DESC LIMIT 1",
    [enquiryId],
  );
  if (!h) throw new AuthError("No hearing is scheduled.");
  const today = istNow().date;
  if (h.date > today) throw new AuthError(`You can update this hearing on ${formatDateTime(h.date)}.`);

  const done = body.done === true;
  const outcome = done ? String(body.outcome ?? "") : "next_date";
  if (!["granted", "rejected", "next_date"].includes(outcome)) throw new AuthError("Choose the outcome of the hearing.");

  const hearingText = formatDateTime(h.date, h.time);
  if (outcome === "granted" || outcome === "rejected") {
    await pool.query("UPDATE case_dates SET status = 'done', outcome = ?, updated_at = NOW() WHERE id = ?", [outcome, h.id]);
    await closeCase(f, outcome);
    await event(enquiryId, "lawyer", `Hearing on ${hearingText}: ${OUTCOME_LABEL[outcome]}. Case closed.`);
    await notify(
      { role: "client", userRef: f.client_id },
      enquiryId,
      outcome === "granted" ? "Bail granted" : "Bail rejected",
      outcome === "granted"
        ? `Good news: bail was granted at the hearing on ${hearingText}. Your case is now in Case history.`
        : `Bail was rejected at the hearing on ${hearingText}. Your lawyer will talk to you about next steps. The case is now in Case history.`,
    );
    return flowForLawyer(lawyerId, enquiryId, origin);
  }

  const reason = String(body.reason ?? "");
  if (!Object.hasOwn(REASONS, reason)) throw new AuthError("Choose the reason for the next date.");
  const reasonText = text(body.reasonText, 500);
  if (reason === "other" && reasonText.length < 3) throw new AuthError("Write the reason.");
  const nextDate = validDate(body.nextDate, "next hearing date");
  const nextTime = validTime(body.nextTime, "next hearing");
  if (nextDate <= today && !(nextDate === today && nextTime > istNow().time)) throw new AuthError("The next date must be later than now.");
  if (nextDate > addDays(today, 730)) throw new AuthError("The next date is too far ahead.");

  await pool.query("UPDATE case_dates SET status = ?, outcome = ?, reason = ?, reason_text = ?, updated_at = NOW() WHERE id = ?", [
    done ? "done" : "not_done",
    done ? "next_date" : null,
    reason,
    reason === "other" ? reasonText : reasonText || null,
    h.id,
  ]);
  await pool.query("INSERT INTO case_dates (enquiry_id, kind, date, time, status) VALUES (?, 'hearing', ?, ?, 'scheduled')", [enquiryId, nextDate, nextTime]);
  const why = reason === "other" ? reasonText : REASONS[reason as Reason];
  const nextText = formatDateTime(nextDate, nextTime);
  await event(enquiryId, "lawyer", `Hearing on ${hearingText} ${done ? "done, next date given" : "not done"} (${why}). Next hearing ${nextText}.`);
  await notify(
    { role: "client", userRef: f.client_id },
    enquiryId,
    "Next hearing date",
    `${done ? "The hearing went ahead and the court gave a next date" : "The hearing didn't go ahead"} (${why}). Next hearing: ${nextText}.`,
  );
  return flowForLawyer(lawyerId, enquiryId, origin);
}

async function closeCase(f: FlowRow, outcome: "granted" | "rejected") {
  const escrow = f.escrow_status === "held" ? "release_due" : f.escrow_status;
  await pool.query("UPDATE case_flows SET stage = 'closed', outcome = ?, closed_at = NOW(), escrow_status = ? WHERE enquiry_id = ?", [
    outcome,
    escrow,
    f.enquiry_id,
  ]);
  // Internal statistics only (never shown in the app or on the website).
  await pool.query("INSERT IGNORE INTO lawyer_case_results (enquiry_id, lawyer_id, result, mode) VALUES (?, ?, ?, ?)", [
    f.enquiry_id,
    f.lawyer_id,
    outcome === "granted" ? "win" : "loss",
    f.mode,
  ]);
  await pool.query("UPDATE enquiries SET status = 'closed' WHERE id = ?", [f.enquiry_id]);
}

// ---------- Direct deals: remind the lawyer to report ----------

export type PendingUpdate = { enquiryId: number; clientName: string; practiceArea: string; why: string };

/**
 * Direct-deal cases where the lawyer owes us an update: no dates yet, or a hearing date has passed without a result.
 * Shown when the lawyer opens the app. Dismissing (with a reason) hides it until something new becomes due.
 */
export async function pendingDirectUpdates(lawyerId: string): Promise<PendingUpdate[]> {
  await syncFlows({ lawyerId });
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT f.enquiry_id, f.stage, f.alert_dismissed_at, f.created_at, e.practice_area, c.name client_name,
            (SELECT CONCAT(h.date, ' ', COALESCE(h.time, '00:00')) FROM case_dates h
              WHERE h.enquiry_id = f.enquiry_id AND h.kind = 'hearing' AND h.status = 'scheduled' ORDER BY h.id DESC LIMIT 1) hearing
       FROM case_flows f JOIN enquiries e ON e.id = f.enquiry_id LEFT JOIN clients c ON c.id = f.client_id
      WHERE f.lawyer_id = ? AND f.mode = 'direct' AND f.stage <> 'closed'`,
    [lawyerId],
  );
  const out: PendingUpdate[] = [];
  for (const r of rows) {
    const dismissed = r.alert_dismissed_at ? new Date(r.alert_dismissed_at).getTime() : 0;
    let due: number | null = null;
    let why = "";
    if (r.stage === "dates") {
      due = new Date(r.created_at).getTime();
      why = "Add the filing and hearing dates";
    } else if (r.hearing) {
      // Due once the hearing time has passed (India time). A dismissal before that doesn't hide it.
      const [date, time] = String(r.hearing).split(" ");
      const at = new Date(`${date}T${time || "00:00"}:00+05:30`).getTime();
      if (at <= Date.now()) {
        due = at;
        why = `Update the result of the hearing on ${formatDateTime(date, time)}`;
      }
    }
    if (due != null && due > dismissed) {
      out.push({ enquiryId: r.enquiry_id, clientName: r.client_name ?? "Client", practiceArea: r.practice_area, why });
    }
  }
  return out;
}

export async function dismissDirectAlert(lawyerId: string, enquiryId: number, reason: unknown) {
  const f = await lawyerFlowRow(lawyerId, enquiryId);
  const why = text(reason, 300);
  if (why.length < 3) throw new AuthError("Tell us why you're dismissing this.");
  await pool.query("UPDATE case_flows SET alert_dismissed_at = NOW(), alert_dismiss_reason = ? WHERE enquiry_id = ?", [why, f.enquiry_id]);
  await event(enquiryId, "lawyer", `Lawyer dismissed the update reminder: ${why}`);
  return { ok: true };
}

// ---------- Calendar ----------

export type CalendarEvent = {
  id: number;
  enquiryId: number;
  kind: "filing" | "hearing";
  date: string;
  time: string | null;
  title: string;
  where: string;
  status: CaseDate["status"];
};

export async function calendarEvents(role: "client" | "lawyer", userRef: string | number, fromDate?: string): Promise<CalendarEvent[]> {
  await syncFlows(role === "client" ? { clientId: Number(userRef) } : { lawyerId: String(userRef) });
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT d.*, e.practice_area, e.court, e.court_name, e.city, c.name client_name, l.name lawyer_name
       FROM case_dates d
       JOIN case_flows f ON f.enquiry_id = d.enquiry_id
       JOIN enquiries e ON e.id = d.enquiry_id
       LEFT JOIN clients c ON c.id = f.client_id
       LEFT JOIN lawyers l ON l.id = f.lawyer_id
      WHERE ${role === "client" ? "f.client_id = ?" : "f.lawyer_id = ?"} AND d.status <> 'replaced' ${fromDate ? "AND d.date >= ?" : ""}
      ORDER BY d.date, d.time`,
    fromDate ? [userRef, fromDate] : [userRef],
  );
  return rows.map((r) => ({
    id: r.id,
    enquiryId: r.enquiry_id,
    kind: r.kind,
    date: r.date,
    time: r.time ?? null,
    title: `${r.kind === "filing" ? "Filing" : "Hearing"}: ${role === "lawyer" ? (r.client_name ?? "Client") : (r.lawyer_name ?? "Your case")} (${r.practice_area})`,
    where: [r.court_name || r.court, r.city].filter(Boolean).join(", "),
    status: r.status,
  }));
}

// ---------- Admin ----------

export async function listFlowsAdmin(filter: { stage?: string; escrow?: string }) {
  await syncFlows();
  const cond: string[] = [];
  const args: unknown[] = [];
  if (filter.stage && Object.hasOwn(STAGE_LABEL, filter.stage)) (cond.push("f.stage = ?"), args.push(filter.stage));
  if (filter.escrow && Object.hasOwn(ESCROW_LABEL, filter.escrow)) (cond.push("f.escrow_status = ?"), args.push(filter.escrow));
  const [rows] = await pool.query<RowDataPacket[]>(
    `${BASE.replace("SELECT f.*", `SELECT f.*, (SELECT CONCAT(h.date, ' ', COALESCE(h.time, '')) FROM case_dates h
        WHERE h.enquiry_id = f.enquiry_id AND h.kind = 'hearing' AND h.status = 'scheduled' ORDER BY h.id DESC LIMIT 1) next_hearing`)}
      ${cond.length ? `WHERE ${cond.join(" AND ")}` : ""} ORDER BY f.updated_at DESC LIMIT 500`,
    args,
  );
  return rows.map((r) => ({
    enquiryId: r.enquiry_id as number,
    mode: r.mode as Mode,
    stage: r.stage as Stage,
    clientName: (r.client_name ?? "") as string,
    lawyerId: r.lawyer_id as string,
    lawyerName: (r.lawyer_name ?? "") as string,
    practiceArea: r.practice_area as string,
    city: r.city as string,
    vkStatus: r.vk_status as string,
    nextHearing: r.next_hearing ? formatDateTime(String(r.next_hearing).slice(0, 10), String(r.next_hearing).slice(11) || null) : null,
    caseFee: (r.case_fee ?? null) as number | null,
    aggregatorPaid: Number(r.aggregator_fee ?? 0),
    amountDue: remainingDue(r.case_fee, r.aggregator_fee),
    payout: (r.lawyer_payout ?? null) as number | null,
    escrowStatus: r.escrow_status as EscrowStatus,
    outcome: (r.outcome ?? null) as "granted" | "rejected" | null,
    dismissReason: (r.alert_dismiss_reason ?? null) as string | null,
    updatedAt: iso(r.updated_at)!,
  }));
}

export async function setEscrow(enquiryId: number, to: "released" | "refunded") {
  await ensureSchema();
  const [[f]] = await pool.query<RowDataPacket[]>(
    "SELECT f.*, e.aggregator_fee FROM case_flows f JOIN enquiries e ON e.id = f.enquiry_id WHERE f.enquiry_id = ?",
    [enquiryId],
  );
  if (!f) throw new Error("Case not found.");
  const held = remainingDue(f.case_fee, f.aggregator_fee);
  const allowed = to === "released" ? ["release_due", "held"] : ["held", "release_due"];
  if (!allowed.includes(f.escrow_status)) throw new Error(`The case fee is "${ESCROW_LABEL[f.escrow_status as EscrowStatus]}", so it can't be ${to}.`);
  if (to === "released" && f.stage !== "closed") throw new Error("Release the fee only after the lawyer updates the result.");
  await pool.query("UPDATE case_flows SET escrow_status = ?, escrow_released_at = NOW() WHERE enquiry_id = ?", [to, enquiryId]);
  if (to === "released") {
    await event(enquiryId, "admin", `GetMeBail released Rs. ${f.lawyer_payout} to the lawyer.`);
    await notify({ role: "lawyer", userRef: f.lawyer_id }, enquiryId, "Payment released", `Rs. ${f.lawyer_payout} for request #${enquiryId} has been released to you.`);
  } else {
    await event(enquiryId, "admin", `GetMeBail refunded the case fee paid into escrow (Rs. ${held}) to the client.`);
    await notify({ role: "client", userRef: f.client_id }, enquiryId, "Case fee refunded", `The Rs. ${held} you paid into escrow has been refunded.`);
  }
}

/** Internal win / loss points per lawyer, for the admin panel only. */
export async function lawyerResults(lawyerId?: string) {
  await ensureSchema();
  const [rows] = await pool.query<RowDataPacket[]>(
    `SELECT lawyer_id, SUM(result = 'win') wins, SUM(result = 'loss') losses FROM lawyer_case_results ${lawyerId ? "WHERE lawyer_id = ?" : ""} GROUP BY lawyer_id`,
    lawyerId ? [lawyerId] : [],
  );
  return new Map(rows.map((r) => [r.lawyer_id as string, { wins: Number(r.wins ?? 0), losses: Number(r.losses ?? 0) }]));
}

export { readCaseFile };
