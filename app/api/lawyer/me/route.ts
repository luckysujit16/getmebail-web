import { listLawyerCases } from "@/lib/data";
import { lawyerClients } from "@/lib/enquiries";
import { updateOwnLawyer } from "@/lib/appAuth";
import { json, preflight, withLawyer } from "../../_shared";

export const dynamic = "force-dynamic";

// GET /api/lawyer/me/  -> { lawyer, cases, clients, waiting }
// The signed-in lawyer's profile, booked cases, and clients our team assigned to them (after the client paid).
export async function GET(req: Request) {
  return withLawyer(req, async (lawyer) => {
    const [cases, assigned] = await Promise.all([listLawyerCases(lawyer.id), lawyerClients(lawyer.id)]);
    return json({ lawyer, cases, clients: assigned.clients, waiting: assigned.waiting });
  });
}

// POST /api/lawyer/me/  { title?, city?, email?, experience?, languages?, education?, responseTime?, bio?,
//                        practiceAreas?, areaFees?, serviceCharge? }  -> { lawyer }
// Lawyers edit their own profile and fees. Name, mobile and Bar Council number can't be changed here.
export async function POST(req: Request) {
  return withLawyer(req, async (lawyer) => {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    return json({ lawyer: await updateOwnLawyer(lawyer.id, body) });
  });
}

export const OPTIONS = preflight;
