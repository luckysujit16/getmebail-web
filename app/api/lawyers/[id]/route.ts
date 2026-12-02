import { findLawyer } from "@/lib/data";
import { json, preflight, serverError, toApiLawyer } from "../../_shared";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const lawyer = await findLawyer(id);
    return lawyer ? json(toApiLawyer(lawyer)) : json({ error: "Lawyer not found" }, 404);
  } catch (err) {
    return serverError(err);
  }
}

export const OPTIONS = preflight;
