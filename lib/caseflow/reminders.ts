// Date reminders for clients and lawyers: one day before (from 9 am) and on the day (from 7 am, with the time).
// Runs every 5 minutes inside the server (started from instrumentation.ts) and also when cases are opened.
import type { RowDataPacket } from "mysql2/promise";
import { pool } from "../db";
import { ensureSchema } from "../schema";
import { addDays, formatDateTime, istNow } from "./flow";
import { notify } from "./notify";

let running = false;

export async function sendDueReminders() {
  if (running) return;
  running = true;
  try {
    await ensureSchema();
    const now = istNow();
    const tomorrow = addDays(now.date, 1);
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT d.*, f.client_id, f.lawyer_id, e.court, e.court_name, e.city, c.name client_name
         FROM case_dates d
         JOIN case_flows f ON f.enquiry_id = d.enquiry_id
         JOIN enquiries e ON e.id = d.enquiry_id
         LEFT JOIN clients c ON c.id = f.client_id
        WHERE d.status = 'scheduled' AND f.stage <> 'closed'
          AND ((d.date = ? AND d.remind_before_sent = 0) OR (d.date = ? AND d.remind_day_sent = 0))`,
      [tomorrow, now.date],
    );
    for (const d of rows) {
      const isToday = d.date === now.date;
      if (isToday ? now.time < "07:00" : now.time < "09:00") continue;
      const what = d.kind === "filing" ? "Filing date" : "Hearing";
      const when = formatDateTime(d.date, d.time);
      const where = [d.court_name || d.court, d.city].filter(Boolean).join(", ");
      const title = isToday ? `${what} today${d.time ? ` at ${when.split(", ").pop()}` : ""}` : `${what} tomorrow`;
      const body = `${when} · ${where} (request #${d.enquiry_id})`;
      // Mark first so a crash can't send it twice.
      await pool.query(`UPDATE case_dates SET ${isToday ? "remind_day_sent" : "remind_before_sent"} = 1 WHERE id = ?`, [d.id]);
      // A date added on the day itself also counts as "day before" done.
      if (isToday) await pool.query("UPDATE case_dates SET remind_before_sent = 1 WHERE id = ?", [d.id]);
      await notify({ role: "client", userRef: d.client_id }, d.enquiry_id, title, body);
      await notify({ role: "lawyer", userRef: d.lawyer_id }, d.enquiry_id, title, `${d.client_name ?? "Client"} · ${body}`);
    }
  } catch (e) {
    console.warn("[GetMeBail reminders]", (e as Error).message);
  } finally {
    running = false;
  }
}

const g = globalThis as unknown as { gmbReminderTimer?: NodeJS.Timeout };

export function startReminderLoop() {
  if (g.gmbReminderTimer) return;
  g.gmbReminderTimer = setInterval(() => void sendDueReminders(), 5 * 60 * 1000);
  setTimeout(() => void sendDueReminders(), 15_000);
}
