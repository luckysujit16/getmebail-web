import { NextResponse } from "next/server";
import { accountFromRequest, AuthError, type Account, type AppClient, type AppLawyer } from "@/lib/appAuth";
import type { Lawyer } from "@/lib/lawyers";

// Lets the mobile app (including Expo web in a browser) call these routes.
export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: CORS });

export const preflight = () => new NextResponse(null, { status: 204, headers: CORS });

/** Website Lawyer -> API shape. The API calls the aggregator service charge `serviceCharge`. */
export const toApiLawyer = ({ commission, ...rest }: Lawyer) => ({ ...rest, serviceCharge: commission });

const HINTS: Record<string, string> = {
  ER_BAD_DB_ERROR: "The getmebail database doesn't exist yet. Import database/schema.sql in phpMyAdmin.",
  ER_NO_SUCH_TABLE: "Tables are missing. Import database/schema.sql in phpMyAdmin.",
  ER_ACCESS_DENIED_ERROR: "MySQL rejected the user or password. Check DB_USER and DB_PASSWORD in .env.",
  ECONNREFUSED: "MySQL isn't running. Start MySQL in the XAMPP Control Panel.",
};

/** 500 response. Shows the database error while developing so setup problems are easy to spot. */
export function serverError(err: unknown) {
  if (err instanceof AuthError) return json({ error: err.message }, err.status);
  console.error(err);
  const e = err as { code?: string; sqlMessage?: string; message?: string };
  if (process.env.NODE_ENV === "production") return json({ error: "Server error" }, 500);
  return json({ error: "Server error", code: e.code, detail: e.sqlMessage ?? e.message, hint: e.code ? HINTS[e.code] : undefined }, 500);
}

const SUSPENDED = "This account is suspended. Please contact GetMeBail support.";

/** Runs `fn` for any signed-in account (client or lawyer). 401 = not signed in or session expired. */
export async function withAccount(req: Request, fn: (account: Account) => Promise<Response>) {
  try {
    const account = await accountFromRequest(req);
    if (!account) return json({ error: "Please sign in." }, 401);
    if (account.role === "client" && account.client.status !== "active") return json({ error: SUSPENDED }, 403);
    return await fn(account);
  } catch (err) {
    return serverError(err);
  }
}

/** Runs `fn` only for a signed-in, active client. 403 = suspended or not a client account. */
export function withClient(req: Request, fn: (client: AppClient) => Promise<Response>) {
  return withAccount(req, async (a) => (a.role === "client" ? fn(a.client) : json({ error: "This is for client accounts." }, 403)));
}

/** Runs `fn` only for a signed-in lawyer (any approval status; the app shows it). */
export function withLawyer(req: Request, fn: (lawyer: AppLawyer) => Promise<Response>) {
  return withAccount(req, async (a) => (a.role === "lawyer" ? fn(a.lawyer) : json({ error: "This is for lawyer accounts." }, 403)));
}
