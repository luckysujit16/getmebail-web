import { listLawyerCases } from "@/lib/data";
import { json, preflight, withLawyer } from "../../_shared";

export const dynamic = "force-dynamic";

// GET /api/lawyer/me/  -> { lawyer, cases }  (signed-in lawyer's own profile and booked cases)
export async function GET(req: Request) {
  return withLawyer(req, async (lawyer) => json({ lawyer, cases: await listLawyerCases(lawyer.id) }));
}

export const OPTIONS = preflight;
