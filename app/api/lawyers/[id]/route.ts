import { findLawyer } from "@/lib/data";
import { publicReviews } from "@/lib/reviews";
import { json, preflight, toApiLawyer, withClient } from "../../_shared";

export const dynamic = "force-dynamic";

// GET /api/lawyers/:id/  (signed-in clients only; inactive lawyers are hidden)
// Includes recentReviews: the latest 20 visible client reviews (client first name only).
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withClient(req, async () => {
    const { id } = await params;
    const lawyer = await findLawyer(id);
    return lawyer ? json({ ...toApiLawyer(lawyer), recentReviews: await publicReviews(lawyer.id) }) : json({ error: "Lawyer not found" }, 404);
  });
}

export const OPTIONS = preflight;
