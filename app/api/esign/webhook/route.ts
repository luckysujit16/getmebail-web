import { completeSigning } from "@/lib/caseflow/flow";
import { esignProvider } from "@/lib/caseflow/esign";

export const dynamic = "force-dynamic";

// POST /api/esign/webhook/  Callback from the eSign provider when a document is signed (set this URL in the provider's dashboard).
export async function POST(req: Request) {
  const p = esignProvider();
  if (!p.webhook) return new Response("Not used by this provider", { status: 404 });
  const ref = await p.webhook(req);
  if (ref) {
    const s = await p.fetchSigned(ref);
    if (s.status === "signed") await completeSigning(ref, { signerName: s.signerName, pdf: s.pdf });
  }
  return new Response("ok");
}
