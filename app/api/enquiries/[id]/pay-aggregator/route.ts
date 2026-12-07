import { payAggregatorFee } from "@/lib/enquiries";
import { json, preflight, withClient } from "../../../_shared";

export const dynamic = "force-dynamic";

// POST /api/enquiries/:id/pay-aggregator/  { handling: "getmebail" | "personal" }  -> the request
// Pays the aggregator fee for the assigned lawyer: 2x if GetMeBail handles the case start to end, 1x if personally.
// Simulated until a payment gateway is added.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withClient(req, async (client) => {
    const body = await req.json().catch(() => ({}));
    return json(await payAggregatorFee(client.id, Number(id), body.handling));
  });
}

export const OPTIONS = preflight;
