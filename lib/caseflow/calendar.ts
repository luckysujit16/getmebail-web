// Calendar feed (.ics) for a lawyer's filing and hearing dates. Adding its link in Google Calendar
// ("Other calendars" > "From URL") keeps every date in the lawyer's Google Calendar, updated automatically.
import { randomBytes } from "crypto";
import type { RowDataPacket } from "mysql2/promise";
import { pool } from "../db";
import { ensureSchema } from "../schema";
import { addDays, calendarEvents, type CalendarEvent } from "./flow";

export async function calendarToken(lawyerId: string): Promise<string> {
  await ensureSchema();
  const [[r]] = await pool.query<RowDataPacket[]>("SELECT calendar_token FROM lawyers WHERE id = ?", [lawyerId]);
  if (r?.calendar_token) return r.calendar_token;
  const token = randomBytes(16).toString("hex");
  await pool.query("UPDATE lawyers SET calendar_token = ? WHERE id = ? AND calendar_token IS NULL", [token, lawyerId]);
  const [[again]] = await pool.query<RowDataPacket[]>("SELECT calendar_token FROM lawyers WHERE id = ?", [lawyerId]);
  return again.calendar_token;
}

export async function lawyerByCalendarToken(token: string): Promise<string | null> {
  if (!/^[a-f0-9]{32}$/.test(token)) return null;
  await ensureSchema();
  const [[r]] = await pool.query<RowDataPacket[]>("SELECT id FROM lawyers WHERE calendar_token = ?", [token]);
  return r?.id ?? null;
}

const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/[,;]/g, (m) => `\\${m}`).replace(/\n/g, "\\n");
const compact = (date: string, time?: string | null) => `${date.replace(/-/g, "")}${time ? `T${time.replace(":", "")}00` : ""}`;

/** End time: hearings get one hour; filing dates are all-day. */
function range(e: CalendarEvent): [string, string, boolean] {
  if (!e.time) return [compact(e.date), compact(addDays(e.date, 1)), true];
  const [h, m] = e.time.split(":").map(Number);
  const end = `${String(Math.min(23, h + 1)).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  return [compact(e.date, e.time), compact(e.date, end), false];
}

export function icsFeed(events: CalendarEvent[], name: string) {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GetMeBail//Case dates//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${icsText(name)}`,
    "X-WR-TIMEZONE:Asia/Kolkata",
    "BEGIN:VTIMEZONE",
    "TZID:Asia/Kolkata",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:+0530",
    "TZOFFSETTO:+0530",
    "TZNAME:IST",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
  for (const e of events.filter((x) => x.status !== "replaced")) {
    const [start, end, allDay] = range(e);
    lines.push(
      "BEGIN:VEVENT",
      `UID:gmb-date-${e.id}@getmebail`,
      `DTSTAMP:${stamp}`,
      allDay ? `DTSTART;VALUE=DATE:${start}` : `DTSTART;TZID=Asia/Kolkata:${start}`,
      allDay ? `DTEND;VALUE=DATE:${end}` : `DTEND;TZID=Asia/Kolkata:${end}`,
      `SUMMARY:${icsText(e.title)}`,
      `LOCATION:${icsText(e.where)}`,
      `DESCRIPTION:${icsText(`GetMeBail request #${e.enquiryId}`)}`,
      "BEGIN:VALARM",
      "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      "DESCRIPTION:Reminder",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

export async function lawyerIcs(lawyerId: string) {
  return icsFeed(await calendarEvents("lawyer", lawyerId), "GetMeBail hearings");
}

/** One-tap "Add to Google Calendar" link for a single date. */
export function googleCalendarLink(e: Pick<CalendarEvent, "date" | "time" | "title" | "where" | "enquiryId">) {
  const [start, end] = range({ ...e, id: 0, kind: e.time ? "hearing" : "filing", status: "scheduled" });
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${start}/${end}`,
    ctz: "Asia/Kolkata",
    location: e.where,
    details: `GetMeBail request #${e.enquiryId}`,
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}
