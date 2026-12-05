import { payLawyerList } from "@/lib/enquiries";
import { json, preflight, withClient } from "../../../_shared";

export const dynamic = "force-dynamic";

// POST /api/enquiries/:id/unlock/  -> pays the lawyer-list fee (simulated until a gateway is added), returns the request
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withClient(req, async (client) => json(await payLawyerList(client.id, Number(id))));
}

export const OPTIONS = preflight;
