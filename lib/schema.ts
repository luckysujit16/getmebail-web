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
    // Case fee per area of law, e.g. {"Family Law": 25000}. Areas not listed use the default `fee`.
    await addColumn("lawyers", "area_fees", "TEXT NULL AFTER fee");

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
    // Case requests from clients (area of law, city, court). The team calls the client to consult them.
    await pool.query(`CREATE TABLE IF NOT EXISTS enquiries (
      id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      client_id     INT UNSIGNED NOT NULL,
      practice_area VARCHAR(80)  NOT NULL,
      city          VARCHAR(80)  NOT NULL,
      court         VARCHAR(80)  NOT NULL,
      court_name    VARCHAR(160) NULL,
      details       TEXT         NULL,
      call_time     ENUM('morning','afternoon','evening') NULL,
      status        ENUM('new','contacted','lawyer_assigned','closed') NOT NULL DEFAULT 'new',
      created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_enquiries_client (client_id),
      INDEX idx_enquiries_status (status, created_at)
    )`);
    await addColumn("enquiries", "call_time", "ENUM('morning','afternoon','evening') NULL AFTER details");
    await addColumn("enquiries", "fee", "INT UNSIGNED NOT NULL DEFAULT 0 AFTER call_time");
    await addColumn("enquiries", "payment_status", "ENUM('unpaid','paid') NOT NULL DEFAULT 'unpaid' AFTER fee");
    await addColumn("enquiries", "paid_at", "DATETIME NULL AFTER payment_status");
    // Free requests (fee 0, including ones made before the fee existed) need no payment.
    await pool.query("UPDATE enquiries SET payment_status = 'paid' WHERE fee = 0 AND payment_status = 'unpaid'");
    // After the call: client's budget and the ± range the admin allows (used to filter lawyers when assigning).
    await addColumn("enquiries", "budget", "INT UNSIGNED NULL AFTER paid_at");
    await addColumn("enquiries", "budget_range", "INT UNSIGNED NULL AFTER budget");
    // Lawyer assigned by the admin, and the aggregator fee the client pays to see them (1x personal, 2x through GetMeBail).
    await addColumn("enquiries", "lawyer_id", "VARCHAR(64) NULL AFTER budget_range");
    await addColumn("enquiries", "assigned_at", "DATETIME NULL AFTER lawyer_id");
    await addColumn("enquiries", "aggregator_fee", "INT UNSIGNED NULL AFTER assigned_at");
    await addColumn("enquiries", "handling", "ENUM('getmebail','personal') NULL AFTER aggregator_fee");
    await addColumn("enquiries", "aggregator_paid", "INT UNSIGNED NULL AFTER handling");
    await addColumn("enquiries", "aggregator_payment_status", "ENUM('unpaid','paid') NOT NULL DEFAULT 'unpaid' AFTER aggregator_paid");
    await addColumn("enquiries", "aggregator_paid_at", "DATETIME NULL AFTER aggregator_payment_status");
    // Settings the admin can change in the admin panel (e.g. consultation_fee).
    await pool.query(`CREATE TABLE IF NOT EXISTS settings (
      name        VARCHAR(64)  PRIMARY KEY,
      value       VARCHAR(255) NOT NULL,
      updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )`);
    await pool.query("INSERT IGNORE INTO settings (name, value) VALUES ('consultation_fee', '499')");
    // The lawyer a client unlocked for a request (after paying the aggregator fee). Only these can be reviewed.
    await pool.query(`CREATE TABLE IF NOT EXISTS enquiry_lawyers (
      enquiry_id  INT UNSIGNED NOT NULL,
      lawyer_id   VARCHAR(64)  NOT NULL,
      shown_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (enquiry_id, lawyer_id),
      KEY idx_enquiry_lawyers_lawyer (lawyer_id)
    )`);
    // Client reviews. lawyers.rating and lawyers.reviews are calculated from the visible ones.
    await pool.query(`CREATE TABLE IF NOT EXISTS reviews (
      id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      enquiry_id  INT UNSIGNED NOT NULL,
      client_id   INT UNSIGNED NOT NULL,
      lawyer_id   VARCHAR(64)  NOT NULL,
      stars       TINYINT UNSIGNED NOT NULL,
      comment     TEXT NULL,
      status      ENUM('visible','hidden') NOT NULL DEFAULT 'visible',
      created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at  TIMESTAMP NULL,
      UNIQUE KEY uniq_review (enquiry_id, lawyer_id),
      KEY idx_reviews_lawyer (lawyer_id, status),
      CONSTRAINT chk_review_stars CHECK (stars BETWEEN 1 AND 5)
    )`);

    // ---------- Case flow after the aggregator fee is paid (see lib/caseflow) ----------
    // One row per paid request. mode = getmebail (full flow) or direct (client deals with the lawyer; lawyer still reports dates and results).
    await pool.query(`CREATE TABLE IF NOT EXISTS case_flows (
      enquiry_id      INT UNSIGNED PRIMARY KEY,
      lawyer_id       VARCHAR(64)  NOT NULL,
      client_id       INT UNSIGNED NOT NULL,
      mode            ENUM('getmebail','direct') NOT NULL,
      stage           ENUM('vakalatnama','application','dates','hearing','closed') NOT NULL DEFAULT 'vakalatnama',
      vk_status       ENUM('not_sent','sent','signed','failed') NOT NULL DEFAULT 'not_sent',
      vk_details      TEXT NULL,
      vk_file_id      INT UNSIGNED NULL,
      vk_signed_file_id INT UNSIGNED NULL,
      vk_provider     VARCHAR(30)  NULL,
      vk_provider_ref VARCHAR(120) NULL,
      vk_sign_url     VARCHAR(500) NULL,
      vk_signer_name  VARCHAR(160) NULL,
      vk_sent_at      DATETIME NULL,
      vk_signed_at    DATETIME NULL,
      filing_date     VARCHAR(10)  NULL,
      case_fee        INT UNSIGNED NULL,
      lawyer_payout   INT UNSIGNED NULL,
      escrow_status   ENUM('none','due','held','release_due','released','refunded') NOT NULL DEFAULT 'none',
      escrow_paid_at  DATETIME NULL,
      escrow_released_at DATETIME NULL,
      outcome         ENUM('granted','rejected') NULL,
      closed_at       DATETIME NULL,
      alert_dismissed_at DATETIME NULL,
      alert_dismiss_reason VARCHAR(300) NULL,
      created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_flows_lawyer (lawyer_id, stage),
      KEY idx_flows_client (client_id)
    )`);
    // Uploaded or generated documents (Vakalatnama, application drafts). Stored under storage/case-files, never public.
    await pool.query(`CREATE TABLE IF NOT EXISTS case_files (
      id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      enquiry_id  INT UNSIGNED NOT NULL,
      kind        ENUM('vakalatnama','vakalatnama_signed','application') NOT NULL,
      name        VARCHAR(200) NOT NULL,
      mime        VARCHAR(120) NOT NULL,
      size        INT UNSIGNED NOT NULL,
      path        VARCHAR(300) NOT NULL,
      created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_case_files (enquiry_id)
    )`);
    // Application drafts the lawyer uploads for the client to approve. Each upload is a new version.
    await pool.query(`CREATE TABLE IF NOT EXISTS case_drafts (
      id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      enquiry_id  INT UNSIGNED NOT NULL,
      version     SMALLINT UNSIGNED NOT NULL,
      file_id     INT UNSIGNED NOT NULL,
      note        VARCHAR(1000) NULL,
      status      ENUM('pending','changes_requested','approved') NOT NULL DEFAULT 'pending',
      client_comment VARCHAR(2000) NULL,
      reviewed_at DATETIME NULL,
      created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_case_drafts (enquiry_id, version)
    )`);
    // Filing and hearing dates. Dates are India time, stored as text: date 'YYYY-MM-DD', time 'HH:MM'.
    await pool.query(`CREATE TABLE IF NOT EXISTS case_dates (
      id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      enquiry_id  INT UNSIGNED NOT NULL,
      kind        ENUM('filing','hearing') NOT NULL,
      date        VARCHAR(10) NOT NULL,
      time        VARCHAR(5)  NULL,
      status      ENUM('scheduled','done','not_done','replaced') NOT NULL DEFAULT 'scheduled',
      outcome     ENUM('granted','rejected','next_date') NULL,
      reason      VARCHAR(40) NULL,
      reason_text VARCHAR(500) NULL,
      updated_at  DATETIME NULL,
      remind_before_sent TINYINT(1) NOT NULL DEFAULT 0,
      remind_day_sent    TINYINT(1) NOT NULL DEFAULT 0,
      created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_case_dates (enquiry_id),
      KEY idx_case_dates_date (status, date)
    )`);
    // Timeline of everything that happened on a case (shown to the admin, and in short to client and lawyer).
    await pool.query(`CREATE TABLE IF NOT EXISTS case_events (
      id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      enquiry_id  INT UNSIGNED NOT NULL,
      actor       ENUM('client','lawyer','admin','system') NOT NULL,
      text        VARCHAR(500) NOT NULL,
      created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_case_events (enquiry_id, created_at)
    )`);
    // Internal win / loss points per lawyer. For GetMeBail's own analysis only: never sent to the app or website.
    await pool.query(`CREATE TABLE IF NOT EXISTS lawyer_case_results (
      enquiry_id  INT UNSIGNED PRIMARY KEY,
      lawyer_id   VARCHAR(64) NOT NULL,
      result      ENUM('win','loss') NOT NULL,
      mode        ENUM('getmebail','direct') NOT NULL,
      created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_results_lawyer (lawyer_id)
    )`);
    // In-app alerts for clients and lawyers (also sent as push notifications when the phone registered for them).
    await pool.query(`CREATE TABLE IF NOT EXISTS notifications (
      id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      role        ENUM('client','lawyer') NOT NULL,
      user_ref    VARCHAR(64)  NOT NULL,
      enquiry_id  INT UNSIGNED NULL,
      title       VARCHAR(160) NOT NULL,
      body        VARCHAR(500) NOT NULL,
      read_at     DATETIME NULL,
      created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_notifications_user (role, user_ref, created_at)
    )`);
    await pool.query(`CREATE TABLE IF NOT EXISTS push_tokens (
      token       VARCHAR(200) PRIMARY KEY,
      role        ENUM('client','lawyer') NOT NULL,
      user_ref    VARCHAR(64)  NOT NULL,
      updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_push_user (role, user_ref)
    )`);
    // Secret token for each lawyer's calendar feed (subscribe to it from Google Calendar).
    await addColumn("lawyers", "calendar_token", "CHAR(32) NULL");
  })().catch((e) => {
    ready = null; // try again on the next request
    throw e;
  });
  return ready;
}
