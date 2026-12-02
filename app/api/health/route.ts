import { pool } from "@/lib/db";
import { json, serverError } from "../_shared";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await pool.query("SELECT 1");
    return json({ ok: true });
  } catch (err) {
    return serverError(err);
  }
}
