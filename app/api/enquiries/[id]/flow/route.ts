import { flowForClient, payEscrow, reviewDraft, signingLink } from "@/lib/caseflow/flow";
import { originOf } from "@/lib/caseflow/files";
import { json, preflight, withClient } from "../../../_shared";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/enquiries/:id/flow/  -> the case progress after the aggregator fee: Vakalatnama, drafts, dates, payment, result
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  return withClient(req, async (client) => json(await flowForClient(client.id, Number(id), originOf(req))));
}

// POST /api/enquiries/:id/flow/
//   { action: "sign" }                                   -> { url }  Aadhaar eSign link for the Vakalatnama
//   { action: "review", draftId, approve, comment? }     -> flow     approve the application draft or ask for changes
//   { action: "pay" }                                    -> flow     pay the case fee into escrow (simulated)
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  return withClient(req, async (client) => {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const n = Number(id);
    if (body.action === "sign") return json(await signingLink(client.id, n));
    if (body.action === "review") return json(await reviewDraft(client.id, n, body, originOf(req)));
    if (body.action === "pay") return json(await payEscrow(client.id, n, originOf(req)));
    return json({ error: "Unknown action." }, 400);
  });
}

export const OPTIONS = preflight;
