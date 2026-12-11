import { lawyerByCalendarToken, lawyerIcs } from "@/lib/caseflow/calendar";

export const dynamic = "force-dynamic";

// GET /api/calendar/:token/  -> .ics feed of the lawyer's dates. Subscribe to this link in Google Calendar.
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const lawyerId = await lawyerByCalendarToken(token.replace(/\.ics$/, ""));
  if (!lawyerId) return new Response("Not found", { status: 404 });
  return new Response(await lawyerIcs(lawyerId), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "no-store", "Content-Disposition": 'inline; filename="getmebail.ics"' },
  });
}
