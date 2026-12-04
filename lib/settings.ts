// Settings the admin changes in the admin panel (Settings page).
import type { RowDataPacket } from "mysql2/promise";
import { pool } from "./db";
import { ensureSchema } from "./schema";

export const MAX_CONSULTATION_FEE = 100_000;

/** Consultation fee in rupees that a client pays after sending a case request. 0 = free. */
export async function getConsultationFee(): Promise<number> {
  await ensureSchema();
  const [rows] = await pool.query<RowDataPacket[]>("SELECT value FROM settings WHERE name = 'consultation_fee'");
  const n = Math.round(Number(rows[0]?.value ?? 0));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export async function setConsultationFee(fee: number) {
  await ensureSchema();
  await pool.query(
    "INSERT INTO settings (name, value) VALUES ('consultation_fee', ?) ON DUPLICATE KEY UPDATE value = VALUES(value)",
    [String(fee)],
  );
}
