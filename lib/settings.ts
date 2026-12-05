// Settings the admin changes in the admin panel (Settings page).
import type { RowDataPacket } from "mysql2/promise";
import { pool } from "./db";
import { ensureSchema } from "./schema";

export const MAX_FEE_SETTING = 100_000;

type FeeSetting = "consultation_fee" | "lawyer_list_fee";

async function getFee(name: FeeSetting): Promise<number> {
  await ensureSchema();
  const [rows] = await pool.query<RowDataPacket[]>("SELECT value FROM settings WHERE name = ?", [name]);
  const n = Math.round(Number(rows[0]?.value ?? 0));
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

async function setFee(name: FeeSetting, fee: number) {
  await ensureSchema();
  await pool.query("INSERT INTO settings (name, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)", [name, String(fee)]);
}

/** Consultation fee in rupees that a client pays after sending a case request. 0 = free. */
export const getConsultationFee = () => getFee("consultation_fee");
export const setConsultationFee = (fee: number) => setFee("consultation_fee", fee);

/** Fee in rupees to unlock the list of matching lawyers for a request. 0 = free. */
export const getLawyerListFee = () => getFee("lawyer_list_fee");
export const setLawyerListFee = (fee: number) => setFee("lawyer_list_fee", fee);
