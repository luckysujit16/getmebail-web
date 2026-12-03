import type { NextRequest } from "next/server";
import { listLawyers } from "@/lib/data";
import { json, preflight, toApiLawyer, withClient } from "../_shared";

export const dynamic = "force-dynamic";

// GET /api/lawyers/?q=pune&area=Family%20Law  (signed-in clients only)
export async function GET(req: NextRequest) {
  return withClient(req, async () => {
    const q = req.nextUrl.searchParams.get("q") ?? undefined;
    const area = req.nextUrl.searchParams.get("area") ?? undefined;
    return json((await listLawyers({ q, area })).map(toApiLawyer));
  });
}

export const OPTIONS = preflight;
