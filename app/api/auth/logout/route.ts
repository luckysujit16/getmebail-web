import { logout } from "@/lib/appAuth";
import { json, preflight, serverError } from "../../_shared";

export const dynamic = "force-dynamic";

// POST /api/auth/logout/  -> ends this session
export async function POST(req: Request) {
  try {
    await logout(req);
    return json({ ok: true });
  } catch (err) {
    return serverError(err);
  }
}

export const OPTIONS = preflight;
