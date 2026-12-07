import { assignedLawyer } from "@/lib/enquiries";
import { json, preflight, toApiLawyer, withClient } from "../../../_shared";

export const dynamic = "force-dynamic";

// GET /api/enquiries/:id/lawyer/  -> { enquiry, lawyer }  the lawyer our team assigned, with their mobile number and
// the client's own review (myReview). 409 until a lawyer is assigned, 402 until the aggregator fee is paid.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withClient(req, async (client) => {
    const { enquiry, lawyer } = await assignedLawyer(client.id, Number(id));
    return json({ enquiry, lawyer: lawyer && { ...toApiLawyer(lawyer), phone: lawyer.phone, myReview: lawyer.myReview } });
  });
}

export const OPTIONS = preflight;
