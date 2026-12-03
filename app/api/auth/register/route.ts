import { register } from "@/lib/appAuth";
import { json, preflight, serverError } from "../../_shared";

export const dynamic = "force-dynamic";

// POST /api/auth/register/  { signupToken, profile }  -> { token, account }
// Lawyers start as "pending" until approved in the admin panel.
export async function POST(req: Request) {
  try {
    return json(await register(await req.json().catch(() => ({}))));
  } catch (err) {
    return serverError(err);
  }
}

export const OPTIONS = preflight;
