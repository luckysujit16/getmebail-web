import { googleSignIn } from "@/lib/appAuth";
import { json, preflight, serverError } from "../../_shared";

export const dynamic = "force-dynamic";

// POST /api/auth/google/  { idToken, role }  -> same answers as verify-otp
export async function POST(req: Request) {
  try {
    return json(await googleSignIn(await req.json().catch(() => ({}))));
  } catch (err) {
    return serverError(err);
  }
}

export const OPTIONS = preflight;
