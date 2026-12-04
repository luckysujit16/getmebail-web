import { payEnquiry } from "@/lib/enquiries";
import { json, preflight, withClient } from "../../../_shared";

export const dynamic = "force-dynamic";

// POST /api/enquiries/:id/pay/  -> the request, now paid (payment simulated until a gateway is added)
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withClient(req, async (client) => json(await payEnquiry(client.id, Number(id))));
}

export const OPTIONS = preflight;
