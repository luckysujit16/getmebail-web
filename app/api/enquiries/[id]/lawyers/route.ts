import { lawyersForEnquiry } from "@/lib/enquiries";
import { json, preflight, toApiLawyer, withClient } from "../../../_shared";

export const dynamic = "force-dynamic";

// GET /api/enquiries/:id/lawyers/  -> { enquiry, lawyers }  up to 5 lawyers in the budget range, best ranked first.
// Each lawyer has myReview (the client's own stars and comment, or null).
// 402 until the lawyer-list fee is paid. Includes each lawyer's mobile number (only shared here, after payment).
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withClient(req, async (client) => {
    const { enquiry, lawyers } = await lawyersForEnquiry(client.id, Number(id));
    return json({ enquiry, lawyers: lawyers.map((l) => ({ ...toApiLawyer(l), phone: l.phone, myReview: l.myReview })) });
  });
}

export const OPTIONS = preflight;
