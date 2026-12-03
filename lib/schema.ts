// Small automatic upgrades for databases created from an older database/schema.sql.
// Runs once per server start; every step is safe to repeat.
import type { RowDataPacket } from "mysql2/promise";
import { pool } from "./db";

let ready: Promise<void> | null = null;

async function column(table: string, name: string) {
  const [rows] = await pool.query<RowDataPacket[]>(`SHOW COLUMNS FROM ${table} LIKE ?`, [name]);
  return rows[0] as { Null: string } | undefined;
}

async function addColumn(table: string, name: string, definition: string) {
  if (!(await column(table, name))) await pool.query(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
}

export function ensureSchema() {
  ready ??= (async () => {
    await addColumn("clients", "status", "ENUM('active','suspended') NOT NULL DEFAULT 'active' AFTER city");
    await addColumn("clients", "google_sub", "VARCHAR(64) NULL UNIQUE AFTER email");
    // Google sign-ups give a mobile number in their profile, but allow NULL for older/edge cases.
    if ((await column("clients", "phone"))?.Null === "NO") await pool.query("ALTER TABLE clients MODIFY phone VARCHAR(20) NULL");

    await addColumn("lawyers", "google_sub", "VARCHAR(64) NULL UNIQUE AFTER email");
    await addColumn("lawyers", "bar_council_no", "VARCHAR(60) NULL AFTER education");

    await pool.query(`CREATE TABLE IF NOT EXISTS otp_codes (
      id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      phone       VARCHAR(20) NOT NULL,
      code_hash   CHAR(64)    NOT NULL,
      expires_at  DATETIME    NOT NULL,
      attempts    TINYINT UNSIGNED NOT NULL DEFAULT 0,
      used        TINYINT(1)  NOT NULL DEFAULT 0,
      created_at  TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_otp_phone (phone, created_at)
    )`);
    // Sign-in sessions for both clients and lawyers. user_ref is clients.id or lawyers.id.
    await pool.query(`CREATE TABLE IF NOT EXISTS app_sessions (
      id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      role        ENUM('client','lawyer') NOT NULL,
      user_ref    VARCHAR(64)  NOT NULL,
      token_hash  CHAR(64)     NOT NULL UNIQUE,
      expires_at  DATETIME     NOT NULL,
      created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_sessions_user (role, user_ref)
    )`);
  })().catch((e) => {
    ready = null; // try again on the next request
    throw e;
  });
  return ready;
}
