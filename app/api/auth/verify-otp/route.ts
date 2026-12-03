import { verifyOtp } from "@/lib/appAuth";
import { json, preflight, serverError } from "../../_shared";

export const dynamic = "force-dynamic";

// POST /api/auth/verify-otp/  { phone, code, role }
//   -> existing account: { token, account }
//   -> new: { needsProfile, signupToken, role, prefill }  (then POST /api/auth/register/)
export async function POST(req: Request) {
  try {
    return json(await verifyOtp(await req.json().catch(() => ({}))));
  } catch (err) {
    return serverError(err);
  }
}

export const OPTIONS = preflight;
