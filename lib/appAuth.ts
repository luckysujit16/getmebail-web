// Mobile app sign-up / sign-in for clients and lawyers.
//  - Phone: a 6-digit code (OTP) sent to the mobile number.
//  - Google: the app sends a Google ID token, checked with Google here.
// New accounts get a short-lived signup token and finish with /api/auth/register (their details).
// Sessions are random tokens; only their SHA-256 hash is stored (app_sessions).
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { createLawyer } from "./adminData";
import { MAX_COMMISSION, MIN_COMMISSION } from "./commission";
import { pool } from "./db";
import { parseAreaFees, PRACTICE_AREAS } from "./lawyers";
import { normalizePhone, phoneVariants } from "./phone";
import { ensureSchema } from "./schema";
import { sendOtpSms, smsConfigured } from "./sms";

const OTP_MINUTES = 5;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_SECONDS = 30;
const OTP_PER_HOUR = 5;
const SESSION_DAYS = 30;
const SIGNUP_MINUTES = 30;

export type Role = "client" | "lawyer";

export class AuthError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const secret = () => process.env.AUTH_SECRET || process.env.ADMIN_SECRET || "getmebail-dev-secret";
const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const otpHash = (phone: string, code: string) => sha256(`${phone}:${code}:${secret()}`);
const safeEqual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// ---------- Accounts ----------

export type AppClient = { id: number; name: string; phone: string; email: string; city: string; status: "active" | "suspended" };
export type AppLawyer = {
  id: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  title: string;
  practiceAreas: string[];
  experience: number;
  /** Default case fee, used for any area without its own fee. */
  fee: number;
  /** Case fee per area of law. Missing areas use `fee`. */
  areaFees: Record<string, number>;
  serviceCharge: number;
  barCouncilNo: string;
  languages: string[];
  bio: string;
  education: string;
  responseTime: string;
  rating: number;
  reviews: number;
  casesHandled: number;
  status: "pending" | "active" | "suspended";
};
export type Account = { role: "client"; client: AppClient } | { role: "lawyer"; lawyer: AppLawyer };

const json = (v: unknown): string[] => (typeof v === "string" ? JSON.parse(v) : ((v as string[]) ?? []));

const toClient = (r: RowDataPacket): AppClient => ({
  id: r.id,
  name: r.name,
  phone: r.phone ?? "",
  email: r.email ?? "",
  city: r.city ?? "",
  status: r.status,
});

const toLawyer = (r: RowDataPacket): AppLawyer => ({
  id: r.id,
  name: r.name,
  phone: r.phone ?? "",
  email: r.email ?? "",
  city: r.city,
  title: r.title,
  practiceAreas: json(r.practice_areas),
  experience: r.experience_years,
  fee: Number(r.fee),
  areaFees: parseAreaFees(r.area_fees),
  serviceCharge: Number(r.service_charge_pct),
  barCouncilNo: r.bar_council_no ?? "",
  languages: json(r.languages),
  bio: r.bio ?? "",
  education: r.education ?? "",
  responseTime: r.response_time ?? "",
  rating: Number(r.rating ?? 0),
  reviews: Number(r.reviews ?? 0),
  casesHandled: Number(r.cases_handled ?? 0),
  status: r.status,
});

const table = (role: Role) => (role === "client" ? "clients" : "lawyers");
const PHONE_MATCH = "REPLACE(REPLACE(phone, ' ', ''), '-', '') IN (?, ?, ?, ?)";

async function findAccount(role: Role, by: { phone?: string; googleSub?: string; email?: string }): Promise<Account | undefined> {
  const where: string[] = [];
  const args: unknown[] = [];
  if (by.phone) {
    where.push(PHONE_MATCH);
    args.push(...phoneVariants(by.phone));
  }
  if (by.googleSub) {
    where.push("google_sub = ?");
    args.push(by.googleSub);
  }
  if (by.email) {
    where.push("LOWER(email) = LOWER(?)");
    args.push(by.email);
  }
  if (!where.length) return undefined;
  const [rows] = await pool.query<RowDataPacket[]>(`SELECT * FROM ${table(role)} WHERE ${where.join(" OR ")} LIMIT 1`, args);
  if (!rows[0]) return undefined;
  return role === "client" ? { role, client: toClient(rows[0]) } : { role, lawyer: toLawyer(rows[0]) };
}

const accountRef = (a: Account) => (a.role === "client" ? String(a.client.id) : a.lawyer.id);
const accountStatus = (a: Account) => (a.role === "client" ? a.client.status : a.lawyer.status);

function parseRole(input: unknown): Role {
  if (input === "client" || input === "lawyer") return input;
  throw new AuthError("Choose whether you are a client or a lawyer.");
}

function parsePhone(input: unknown) {
  const phone = normalizePhone(String(input ?? ""));
  if (!phone) throw new AuthError("Enter a valid 10-digit mobile number.");
  return phone;
}

async function startSession(a: Account) {
  // Suspended clients can't use the app. Lawyers can still sign in to see why (their home screen shows the status).
  if (a.role === "client" && a.client.status === "suspended")
    throw new AuthError("This account is suspended. Please contact GetMeBail support.", 403);
  const token = randomBytes(32).toString("hex");
  await pool.query("INSERT INTO app_sessions (role, user_ref, token_hash, expires_at) VALUES (?, ?, ?, NOW() + INTERVAL ? DAY)", [
    a.role,
    accountRef(a),
    sha256(token),
    SESSION_DAYS,
  ]);
  return { token, account: a };
}

// ---------- Signup tokens (proof that the phone or Google account was verified) ----------

type SignupClaims = { role: Role; phone?: string; googleSub?: string; email?: string; name?: string; exp: number };

function signSignup(c: Omit<SignupClaims, "exp">) {
  const body = Buffer.from(JSON.stringify({ ...c, exp: Date.now() + SIGNUP_MINUTES * 60_000 })).toString("base64url");
  return `${body}.${createHmac("sha256", secret()).update(body).digest("base64url")}`;
}

function readSignup(token: unknown): SignupClaims {
  const [body, sig] = String(token ?? "").split(".");
  if (!body || !sig || !safeEqual(sig, createHmac("sha256", secret()).update(body).digest("base64url")))
    throw new AuthError("Your sign-up session is not valid. Please start again.", 401);
  const c = JSON.parse(Buffer.from(body, "base64url").toString()) as SignupClaims;
  if (c.exp < Date.now()) throw new AuthError("Your sign-up session expired. Please start again.", 401);
  return c;
}

/** Either a session for an existing account, or what the app needs to show the details form. */
export type AuthResult =
  | { token: string; account: Account }
  | { needsProfile: true; signupToken: string; role: Role; prefill: { name: string; email: string; phone: string } };

async function signInOrSignup(role: Role, by: { phone?: string; googleSub?: string; email?: string; name?: string }): Promise<AuthResult> {
  const existing = await findAccount(role, by);
  if (existing) {
    if (by.googleSub) {
      // Link Google to an account first created with the same email.
      await pool.query(`UPDATE ${table(role)} SET google_sub = ? WHERE id = ? AND google_sub IS NULL`, [
        by.googleSub,
        accountRef(existing),
      ]);
    }
    return startSession(existing);
  }
  return {
    needsProfile: true,
    role,
    signupToken: signSignup({ role, phone: by.phone, googleSub: by.googleSub, email: by.email, name: by.name }),
    prefill: { name: by.name ?? "", email: by.email ?? "", phone: by.phone ?? "" },
  };
}

// ---------- Phone ----------

/** Step 1: send a 6-digit code. In development without an SMS provider, the code is returned as devOtp. */
export async function requestOtp(body: { phone?: unknown; role?: unknown }) {
  await ensureSchema();
  const role = parseRole(body.role);
  const phone = parsePhone(body.phone);

  const existing = await findAccount(role, { phone });
  if (existing?.role === "client" && existing.client.status === "suspended")
    throw new AuthError("This account is suspended. Please contact GetMeBail support.", 403);

  const [[recent]] = await pool.query<RowDataPacket[]>(
    `SELECT COUNT(*) n, MAX(created_at > NOW() - INTERVAL ? SECOND) tooSoon FROM otp_codes WHERE phone = ? AND created_at > NOW() - INTERVAL 1 HOUR`,
    [OTP_RESEND_SECONDS, phone],
  );
  if (Number(recent.tooSoon) === 1) throw new AuthError(`Please wait ${OTP_RESEND_SECONDS} seconds before asking for a new code.`, 429);
  if (Number(recent.n) >= OTP_PER_HOUR) throw new AuthError("Too many codes requested. Please try again in an hour.", 429);

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await pool.query("UPDATE otp_codes SET used = 1 WHERE phone = ? AND used = 0", [phone]);
  await pool.query("INSERT INTO otp_codes (phone, code_hash, expires_at) VALUES (?, ?, NOW() + INTERVAL ? MINUTE)", [
    phone,
    otpHash(phone, code),
    OTP_MINUTES,
  ]);
  await sendOtpSms(phone, code);

  // Without an SMS provider the app shows the code on screen: always in `npm run dev`, and in a production
  // build (`npm run build` + `npm start`) only when SHOW_TEST_OTP=true is set in .env, for testing.
  const showCode = !smsConfigured() && (process.env.NODE_ENV !== "production" || process.env.SHOW_TEST_OTP === "true");
  return { phone, isNewUser: !existing, ...(showCode ? { devOtp: code } : {}) };
}

/** Step 2: check the code. Existing account -> session. New -> signup token for the details form. */
export async function verifyOtp(body: { phone?: unknown; code?: unknown; role?: unknown }): Promise<AuthResult> {
  await ensureSchema();
  const role = parseRole(body.role);
  const phone = parsePhone(body.phone);
  const code = String(body.code ?? "").trim();
  if (!/^\d{6}$/.test(code)) throw new AuthError("Enter the 6-digit code.");

  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT id, code_hash, attempts FROM otp_codes WHERE phone = ? AND used = 0 AND expires_at > NOW() ORDER BY id DESC LIMIT 1",
    [phone],
  );
  const otp = rows[0];
  if (!otp) throw new AuthError("The code has expired. Please ask for a new one.");
  if (otp.attempts >= OTP_MAX_ATTEMPTS) throw new AuthError("Too many wrong tries. Please ask for a new code.", 429);
  if (!safeEqual(otp.code_hash, otpHash(phone, code))) {
    await pool.query("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?", [otp.id]);
    throw new AuthError("That code is not correct.");
  }
  await pool.query("UPDATE otp_codes SET used = 1 WHERE id = ?", [otp.id]);
  return signInOrSignup(role, { phone });
}

// ---------- Google ----------

export function googleClientIds() {
  return (process.env.GOOGLE_CLIENT_IDS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

/** Checks a Google ID token with Google and returns who it belongs to. */
async function verifyGoogleIdToken(idToken: string) {
  const ids = googleClientIds();
  if (!ids.length) throw new AuthError("Google sign-in isn't set up on the server yet (GOOGLE_CLIENT_IDS).", 503);
  const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`, { cache: "no-store" });
  if (!res.ok) throw new AuthError("Google sign-in failed. Please try again.", 401);
  const t = (await res.json()) as { aud?: string; sub?: string; email?: string; email_verified?: string | boolean; name?: string; exp?: string; iss?: string };
  const issuerOk = t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com";
  if (!t.sub || !t.aud || !ids.includes(t.aud) || !issuerOk || Number(t.exp) * 1000 < Date.now())
    throw new AuthError("Google sign-in failed. Please try again.", 401);
  if (!(t.email_verified === true || t.email_verified === "true")) throw new AuthError("Your Google email isn't verified.", 401);
  return { googleSub: t.sub, email: t.email ?? "", name: t.name ?? "" };
}

export async function googleSignIn(body: { idToken?: unknown; role?: unknown }): Promise<AuthResult> {
  await ensureSchema();
  const role = parseRole(body.role);
  const g = await verifyGoogleIdToken(String(body.idToken ?? ""));
  return signInOrSignup(role, g);
}

// ---------- Register (details form) ----------

const text = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);

export async function register(body: { signupToken?: unknown; profile?: Record<string, unknown> }) {
  await ensureSchema();
  const claims = readSignup(body.signupToken);
  const p = body.profile ?? {};
  const name = text(p.name, 120);
  const email = text(p.email, 160) || claims.email || "";
  const city = text(p.city, 80);
  // Phone sign-ups already proved their number. Google sign-ups type it in.
  const phone = claims.phone ?? (p.phone ? normalizePhone(String(p.phone)) : null);

  if (name.length < 2) throw new AuthError("Please enter your full name.");
  if (!phone) throw new AuthError("Enter a valid 10-digit mobile number.");
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new AuthError("Enter a valid email or leave it empty.");

  // Someone may have finished signing up in another tab in the meantime.
  const already = await findAccount(claims.role, { phone, googleSub: claims.googleSub });
  if (already) return startSession(already);

  try {
    if (claims.role === "client") {
      const [r] = await pool.query<ResultSetHeader>("INSERT INTO clients (name, phone, email, google_sub, city) VALUES (?, ?, ?, ?, ?)", [
        name,
        phone,
        email || null,
        claims.googleSub ?? null,
        city || null,
      ]);
      return startSession({ role: "client", client: { id: r.insertId, name, phone, email, city, status: "active" } });
    }

    // Lawyer: listed as "pending" until an admin approves them in the admin panel.
    const title = text(p.title, 120);
    const barCouncilNo = text(p.barCouncilNo, 60);
    const practiceAreas = (Array.isArray(p.practiceAreas) ? p.practiceAreas : [])
      .map(String)
      .filter((a) => (PRACTICE_AREAS as readonly string[]).includes(a));
    const experience = Math.round(Number(p.experience));
    // Optional fee per area of law, e.g. { "Family Law": 25000 }. Only the lawyer's own areas are kept.
    const areaFees = Object.fromEntries(
      Object.entries(parseAreaFees(p.areaFees)).filter(([a]) => practiceAreas.includes(a)),
    );
    // The default fee: what they entered, or otherwise their lowest area fee.
    const feeValues = Object.values(areaFees);
    const fee = Math.round(Number(p.fee)) || (feeValues.length ? Math.min(...feeValues) : NaN);
    const serviceCharge = Number(p.serviceCharge);
    if (!title) throw new AuthError("Enter your title, e.g. Advocate or Criminal Lawyer.");
    if (!city) throw new AuthError("Enter your city.");
    if (!barCouncilNo) throw new AuthError("Enter your Bar Council enrolment number.");
    if (!practiceAreas.length) throw new AuthError("Pick at least one practice area.");
    if (!(experience >= 0 && experience <= 70)) throw new AuthError("Enter your years of experience.");
    if (!(fee >= 500 && fee <= 10_000_000)) throw new AuthError("Enter your one-time case fee (at least ₹500).");
    for (const [a, f] of Object.entries(areaFees))
      if (!(f >= 500 && f <= 10_000_000)) throw new AuthError(`Enter a case fee of at least ₹500 for ${a}.`);
    if (!(serviceCharge >= MIN_COMMISSION && serviceCharge <= MAX_COMMISSION))
      throw new AuthError(`Aggregator service charge must be between ${MIN_COMMISSION}% and ${MAX_COMMISSION}%.`);

    const id = await createLawyer({
      name,
      phone,
      email,
      title,
      city,
      practiceAreas,
      experience,
      rating: 0,
      reviews: 0,
      casesHandled: 0,
      fee,
      areaFees,
      serviceCharge,
      languages: text(p.languages).split(",").map((s) => s.trim()).filter(Boolean),
      bio: text(p.bio, 2000),
      education: text(p.education),
      responseTime: "within 4 hours",
      status: "pending",
    });
    await pool.query("UPDATE lawyers SET google_sub = ?, bar_council_no = ? WHERE id = ?", [claims.googleSub ?? null, barCouncilNo, id]);
    const created = await findAccount("lawyer", { phone });
    return startSession(created!);
  } catch (e) {
    if ((e as { code?: string }).code === "ER_DUP_ENTRY")
      throw new AuthError("This mobile number or Google account is already registered. Please sign in instead.", 409);
    throw e;
  }
}

// ---------- Sessions ----------

const bearer = (req: Request) => req.headers.get("authorization")?.match(/^Bearer\s+([a-f0-9]{64})$/i)?.[1];

/** The signed-in account for this request, or undefined. */
export async function accountFromRequest(req: Request): Promise<Account | undefined> {
  const token = bearer(req);
  if (!token) return undefined;
  await ensureSchema();
  const [rows] = await pool.query<RowDataPacket[]>("SELECT role, user_ref FROM app_sessions WHERE token_hash = ? AND expires_at > NOW()", [
    sha256(token),
  ]);
  const s = rows[0];
  if (!s) return undefined;
  const [acc] = await pool.query<RowDataPacket[]>(`SELECT * FROM ${table(s.role)} WHERE id = ?`, [s.user_ref]);
  if (!acc[0]) return undefined;
  return s.role === "client" ? { role: "client", client: toClient(acc[0]) } : { role: "lawyer", lawyer: toLawyer(acc[0]) };
}

export { accountStatus };

export async function logout(req: Request) {
  const token = bearer(req);
  if (token) await pool.query("DELETE FROM app_sessions WHERE token_hash = ?", [sha256(token)]);
}

/**
 * A signed-in lawyer updates their own profile and fees from the app.
 * Name, mobile number and Bar Council number are fixed: only our team can change them (admin panel).
 * Fields left out of `body` keep their current value.
 */
export async function updateOwnLawyer(lawyerId: string, body: Record<string, unknown>): Promise<AppLawyer> {
  await ensureSchema();
  const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM lawyers WHERE id = ?", [lawyerId]);
  if (!rows[0]) throw new AuthError("Account not found.", 404);
  const cur = toLawyer(rows[0]);
  const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);

  const title = has("title") ? text(body.title, 120) : cur.title;
  const city = has("city") ? text(body.city, 80) : cur.city;
  const email = has("email") ? text(body.email, 160) : cur.email;
  const experience = has("experience") ? Math.round(Number(body.experience)) : cur.experience;
  const languages = has("languages")
    ? (Array.isArray(body.languages) ? body.languages.map(String) : text(body.languages).split(","))
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 12)
    : cur.languages;
  const education = has("education") ? text(body.education, 200) : cur.education;
  const responseTime = has("responseTime") ? text(body.responseTime, 60) : cur.responseTime;
  const bio = has("bio") ? text(body.bio, 2000) : cur.bio;
  const practiceAreas = has("practiceAreas")
    ? (Array.isArray(body.practiceAreas) ? body.practiceAreas : [])
        .map(String)
        .filter((a, i, all) => (PRACTICE_AREAS as readonly string[]).includes(a) && all.indexOf(a) === i)
    : cur.practiceAreas;
  const serviceCharge = has("serviceCharge") ? Number(body.serviceCharge) : cur.serviceCharge;
  const areaFees = has("areaFees") ? parseAreaFees(body.areaFees) : cur.areaFees;

  if (!title) throw new AuthError("Enter your title, e.g. Advocate or Criminal Lawyer.");
  if (!city) throw new AuthError("Enter your city.");
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AuthError("Enter a valid email address, or leave it empty.");
  if (!(experience >= 0 && experience <= 70)) throw new AuthError("Enter your years of experience.");
  if (!practiceAreas.length) throw new AuthError("Pick at least one practice area.");
  if (!(serviceCharge >= MIN_COMMISSION && serviceCharge <= MAX_COMMISSION))
    throw new AuthError(`Aggregator service charge must be between ${MIN_COMMISSION}% and ${MAX_COMMISSION}%.`);
  // Every practice area needs a fee: its own, or the default fee.
  const fees = Object.fromEntries(practiceAreas.map((a) => [a, areaFees[a] ?? cur.fee]));
  for (const [a, f] of Object.entries(fees))
    if (!(f >= 500 && f <= 10_000_000)) throw new AuthError(`Enter a case fee of at least ₹500 for ${a}.`);
  const fee = Math.min(...Object.values(fees));

  await pool.query(
    `UPDATE lawyers SET title=?, city=?, email=?, experience_years=?, languages=?, education=?, response_time=?, bio=?,
            practice_areas=?, fee=?, area_fees=?, service_charge_pct=? WHERE id = ?`,
    [title, city, email || null, experience, JSON.stringify(languages), education || null, responseTime || null, bio || null,
     JSON.stringify(practiceAreas), fee, JSON.stringify(fees), serviceCharge, lawyerId],
  );
  const [after] = await pool.query<RowDataPacket[]>("SELECT * FROM lawyers WHERE id = ?", [lawyerId]);
  return toLawyer(after[0]);
}
