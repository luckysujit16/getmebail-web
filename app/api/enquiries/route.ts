import { createEnquiry, listEnquiries } from "@/lib/enquiries";
import { json, preflight, withClient } from "../_shared";

export const dynamic = "force-dynamic";

// GET /api/enquiries/  -> the signed-in client's case requests, newest first
export async function GET(req: Request) {
  return withClient(req, async (client) => json(await listEnquiries(client.id)));
}

// POST /api/enquiries/  { practiceArea, otherArea?, city, court, courtName?, details? }  -> the saved request
export async function POST(req: Request) {
  return withClient(req, async (client) => json(await createEnquiry(client.id, await req.json().catch(() => ({}))), 201));
}

export const OPTIONS = preflight;
