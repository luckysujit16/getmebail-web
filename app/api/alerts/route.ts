import { listAlerts, markAlertsRead } from "@/lib/caseflow/notify";
import { json, preflight, withAccount } from "../_shared";

export const dynamic = "force-dynamic";

const who = (a: Parameters<Parameters<typeof withAccount>[1]>[0]) =>
  a.role === "client" ? { role: "client" as const, userRef: a.client.id } : { role: "lawyer" as const, userRef: a.lawyer.id };

// GET /api/alerts/  -> { alerts, unread }   POST /api/alerts/  -> marks all as read
export async function GET(req: Request) {
  return withAccount(req, async (a) => json(await listAlerts(who(a))));
}

export async function POST(req: Request) {
  return withAccount(req, async (a) => {
    await markAlertsRead(who(a));
    return json({ ok: true });
  });
}

export const OPTIONS = preflight;
