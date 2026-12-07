import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/adminAuth";
import { countNewEnquiries } from "@/lib/enquiries";

export const dynamic = "force-dynamic";

// GET /admin/new-requests/  (admin only) -> { fresh, latestPaidId }
// Polled by the admin panel to show the "new case request" alert and the badge on Case requests.
export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const c = await countNewEnquiries();
  return NextResponse.json({ fresh: c.fresh, latestPaidId: c.latestPaidId }, { headers: { "Cache-Control": "no-store" } });
}
