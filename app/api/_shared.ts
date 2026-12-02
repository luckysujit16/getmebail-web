import { NextResponse } from "next/server";
import type { Lawyer } from "@/lib/lawyers";

// Lets the mobile app (including Expo web in a browser) call these routes.
export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: CORS });

export const preflight = () => new NextResponse(null, { status: 204, headers: CORS });

/** Website Lawyer -> API shape. The API calls the aggregator service charge `serviceCharge`. */
export const toApiLawyer = ({ commission, ...rest }: Lawyer) => ({ ...rest, serviceCharge: commission });

const HINTS: Record<string, string> = {
  ER_BAD_DB_ERROR: "The getmebail database doesn't exist yet. Import database/schema.sql in phpMyAdmin.",
  ER_NO_SUCH_TABLE: "Tables are missing. Import database/schema.sql in phpMyAdmin.",
  ER_ACCESS_DENIED_ERROR: "MySQL rejected the user or password. Check DB_USER and DB_PASSWORD in .env.local.",
  ECONNREFUSED: "MySQL isn't running. Start MySQL in the XAMPP Control Panel.",
};

/** 500 response. Shows the database error while developing so setup problems are easy to spot. */
export function serverError(err: unknown) {
  console.error(err);
  const e = err as { code?: string; sqlMessage?: string; message?: string };
  if (process.env.NODE_ENV === "production") return json({ error: "Server error" }, 500);
  return json({ error: "Server error", code: e.code, detail: e.sqlMessage ?? e.message, hint: e.code ? HINTS[e.code] : undefined }, 500);
}
