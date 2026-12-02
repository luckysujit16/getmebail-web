import type { NextRequest } from "next/server";
import { listLawyers } from "@/lib/data";
import { json, preflight, serverError, toApiLawyer } from "../_shared";

export const dynamic = "force-dynamic";

// GET /api/lawyers?q=pune&area=Family%20Law
export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams.get("q") ?? undefined;
    const area = req.nextUrl.searchParams.get("area") ?? undefined;
    return json((await listLawyers({ q, area })).map(toApiLawyer));
  } catch (err) {
    return serverError(err);
  }
}

export const OPTIONS = preflight;
