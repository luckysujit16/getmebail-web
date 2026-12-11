import { pendingDirectUpdates } from "@/lib/caseflow/flow";
import { json, preflight, withLawyer } from "../../_shared";

export const dynamic = "force-dynamic";

// GET /api/lawyer/pending/  -> direct-deal cases where we still need the lawyer's dates or hearing result (shown on sign-in)
export async function GET(req: Request) {
  return withLawyer(req, async (lawyer) => json(await pendingDirectUpdates(lawyer.id)));
}

export const OPTIONS = preflight;
