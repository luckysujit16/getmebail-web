import { json, preflight, withAccount } from "../../_shared";

export const dynamic = "force-dynamic";

// GET /api/auth/me/  -> { role: "client", client } or { role: "lawyer", lawyer }
export async function GET(req: Request) {
  return withAccount(req, async (account) => json(account));
}

export const OPTIONS = preflight;
