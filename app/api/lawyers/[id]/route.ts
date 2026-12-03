import { findLawyer } from "@/lib/data";
import { json, preflight, toApiLawyer, withClient } from "../../_shared";

export const dynamic = "force-dynamic";

// GET /api/lawyers/:id/  (signed-in clients only; inactive lawyers are hidden)
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return withClient(req, async () => {
    const { id } = await params;
    const lawyer = await findLawyer(id);
    return lawyer ? json(toApiLawyer(lawyer)) : json({ error: "Lawyer not found" }, 404);
  });
}

export const OPTIONS = preflight;
