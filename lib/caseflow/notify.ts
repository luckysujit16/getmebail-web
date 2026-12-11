// In-app alerts for clients and lawyers, also sent as push notifications to phones that registered a push token.
import type { RowDataPacket } from "mysql2/promise";
import { pool } from "../db";
import { ensureSchema } from "../schema";

export type Who = { role: "client" | "lawyer"; userRef: string | number };
export type Alert = { id: number; enquiryId: number | null; title: string; body: string; read: boolean; createdAt: string };

export async function notify(who: Who, enquiryId: number | null, title: string, body: string) {
  await pool.query("INSERT INTO notifications (role, user_ref, enquiry_id, title, body) VALUES (?, ?, ?, ?, ?)", [
    who.role,
    String(who.userRef),
    enquiryId,
    title.slice(0, 160),
    body.slice(0, 500),
  ]);
  void sendPush(who, enquiryId, title, body).catch((e) => console.warn("[GetMeBail push]", e?.message ?? e));
}

/** Expo push service (works for apps built with Expo). Nothing is sent if the phone never registered. */
async function sendPush(who: Who, enquiryId: number | null, title: string, body: string) {
  const [rows] = await pool.query<RowDataPacket[]>("SELECT token FROM push_tokens WHERE role = ? AND user_ref = ?", [who.role, String(who.userRef)]);
  if (!rows.length) return;
  const messages = rows.map((r) => ({ to: r.token, title, body, sound: "default", data: { enquiryId, role: who.role } }));
  const res = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(messages),
  });
  if (!res.ok) throw new Error(`Expo push failed: ${res.status}`);
  // Forget tokens Expo says are no longer valid.
  const out = (await res.json().catch(() => null)) as { data?: { status: string; details?: { error?: string } }[] } | null;
  const dead = (out?.data ?? []).map((d, i) => (d.details?.error === "DeviceNotRegistered" ? rows[i].token : null)).filter(Boolean);
  if (dead.length) await pool.query("DELETE FROM push_tokens WHERE token IN (?)", [dead]);
}

export async function savePushToken(who: Who, token: string) {
  await ensureSchema();
  if (!/^(Expo|Exponent)PushToken\[[\w-]+\]$/.test(token)) return;
  await pool.query(
    "INSERT INTO push_tokens (token, role, user_ref) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE role = VALUES(role), user_ref = VALUES(user_ref)",
    [token, who.role, String(who.userRef)],
  );
}

export async function listAlerts(who: Who): Promise<{ alerts: Alert[]; unread: number }> {
  await ensureSchema();
  const [rows] = await pool.query<RowDataPacket[]>(
    "SELECT * FROM notifications WHERE role = ? AND user_ref = ? ORDER BY created_at DESC, id DESC LIMIT 100",
    [who.role, String(who.userRef)],
  );
  const alerts = rows.map((r) => ({
    id: r.id,
    enquiryId: r.enquiry_id ?? null,
    title: r.title,
    body: r.body,
    read: !!r.read_at,
    createdAt: new Date(r.created_at).toISOString(),
  }));
  return { alerts, unread: alerts.filter((a) => !a.read).length };
}

export async function markAlertsRead(who: Who) {
  await ensureSchema();
  await pool.query("UPDATE notifications SET read_at = NOW() WHERE role = ? AND user_ref = ? AND read_at IS NULL", [who.role, String(who.userRef)]);
}
