import { savePushToken } from "@/lib/caseflow/notify";
import { json, preflight, withAccount } from "../_shared";

export const dynamic = "force-dynamic";

// POST /api/push-token/  { token: "ExponentPushToken[...]" }  -> this phone gets push notifications for the account
export async function POST(req: Request) {
  return withAccount(req, async (a) => {
    const { token } = (await req.json().catch(() => ({}))) as { token?: string };
    await savePushToken(a.role === "client" ? { role: "client", userRef: a.client.id } : { role: "lawyer", userRef: a.lawyer.id }, String(token ?? ""));
    return json({ ok: true });
  });
}

export const OPTIONS = preflight;
