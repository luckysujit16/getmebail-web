import { dismissDirectAlert, flowForLawyer, sendVakalatnama, setDates, updateHearing } from "@/lib/caseflow/flow";
import { originOf } from "@/lib/caseflow/files";
import { json, preflight, withLawyer } from "../../../_shared";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

// GET /api/lawyer/cases/:id/  -> the case flow for one of the lawyer's clients
export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  return withLawyer(req, async (lawyer) => json(await flowForLawyer(lawyer.id, Number(id), originOf(req))));
}

// POST /api/lawyer/cases/:id/
//   { action: "vakalatnama", caseNumber?, policeStation?, clientRole?, opposingParty? }   send for Aadhaar eSign
//   { action: "dates", filingDate?, hearingDate, hearingTime }                             set / change dates
//   { action: "hearing", done, outcome?, reason?, reasonText?, nextDate?, nextTime? }      hearing result
//   { action: "dismiss", reason }                                                          dismiss the update reminder (direct deals)
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  return withLawyer(req, async (lawyer) => {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const n = Number(id);
    const origin = originOf(req);
    switch (body.action) {
      case "vakalatnama":
        return json(await sendVakalatnama(lawyer.id, n, body, origin));
      case "dates":
        return json(await setDates(lawyer.id, n, body, origin));
      case "hearing":
        return json(await updateHearing(lawyer.id, n, body, origin));
      case "dismiss":
        return json(await dismissDirectAlert(lawyer.id, n, body.reason));
      default:
        return json({ error: "Unknown action." }, 400);
    }
  });
}

export const OPTIONS = preflight;
