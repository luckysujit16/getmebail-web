import { calendarToken, googleCalendarLink } from "@/lib/caseflow/calendar";
import { calendarEvents } from "@/lib/caseflow/flow";
import { originOf } from "@/lib/caseflow/files";
import { json, preflight, withAccount } from "../_shared";

export const dynamic = "force-dynamic";

// GET /api/calendar/  -> { events, feedUrl? }  filing and hearing dates for the signed-in client or lawyer.
// Each event has googleUrl ("Add to Google Calendar"). Lawyers also get feedUrl to subscribe from Google Calendar.
export async function GET(req: Request) {
  return withAccount(req, async (a) => {
    const role = a.role;
    const ref = a.role === "client" ? a.client.id : a.lawyer.id;
    const events = (await calendarEvents(role, ref)).map((e) => ({ ...e, googleUrl: googleCalendarLink(e) }));
    const feedUrl = a.role === "lawyer" ? `${originOf(req)}/api/calendar/${await calendarToken(a.lawyer.id)}/` : undefined;
    return json({ events, feedUrl });
  });
}

export const OPTIONS = preflight;
