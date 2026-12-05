import { saveReview } from "@/lib/reviews";
import { json, preflight, withClient } from "../../../_shared";

export const dynamic = "force-dynamic";

// POST /api/enquiries/:id/reviews/  { lawyerId, stars: 1-5, comment? }
//   -> { stars, comment, rating, reviews }  (the lawyer's new rating and review count)
// Only for lawyers the client was shown for this request after paying the lawyer list fee. Sending again changes the review.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withClient(req, async (client) => {
    const body = await req.json().catch(() => ({}));
    return json(await saveReview(client.id, Number(id), body));
  });
}

export const OPTIONS = preflight;
