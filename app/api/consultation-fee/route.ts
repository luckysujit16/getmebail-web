import { getConsultationFee } from "@/lib/settings";
import { json, preflight, withClient } from "../_shared";

export const dynamic = "force-dynamic";

// GET /api/consultation-fee/  -> { fee }  (rupees, set by the admin; 0 = free)
export async function GET(req: Request) {
  return withClient(req, async () => json({ fee: await getConsultationFee() }));
}

export const OPTIONS = preflight;
