import { requestOtp } from "@/lib/appAuth";
import { json, preflight, serverError } from "../../_shared";

export const dynamic = "force-dynamic";

// POST /api/auth/request-otp/  { phone, role: "client" | "lawyer" }  -> { phone, isNewUser, devOtp? }
export async function POST(req: Request) {
  try {
    return json(await requestOtp(await req.json().catch(() => ({}))));
  } catch (err) {
    return serverError(err);
  }
}

export const OPTIONS = preflight;
