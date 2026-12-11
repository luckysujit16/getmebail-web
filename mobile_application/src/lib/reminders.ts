// Reminders on the phone for filing and hearing dates (one day before at 9 am, and on the day at 7 am and 1 hour before),
// plus registering for push notifications from the server. Local reminders work in Expo Go; push needs a development build.
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { Platform } from "react-native";

import { savePushToken, useCalendar, type CalendarEvent } from "./api";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

const compact = (date: string, time?: string | null) => `${date.replace(/-/g, "")}${time ? `T${time.replace(":", "")}00` : ""}`;

/** "Add to Google Calendar" link for one date (India time). */
export function googleCalendarUrl(e: { date: string; time: string | null; title: string; where: string; enquiryId: number }) {
  let dates: string;
  if (e.time) {
    const [h, m] = e.time.split(":").map(Number);
    dates = `${compact(e.date, e.time)}/${compact(e.date, `${String(Math.min(23, h + 1)).padStart(2, "0")}:${String(m).padStart(2, "0")}`)}`;
  } else {
    const d = new Date(`${e.date}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    dates = `${compact(e.date)}/${compact(d.toISOString().slice(0, 10))}`;
  }
  const q = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates, ctz: "Asia/Kolkata", location: e.where, details: `GetMeBail request #${e.enquiryId}` });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

/** A date/time in India as a real moment. */
const ist = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`);

function remindersFor(e: CalendarEvent) {
  const what = e.kind === "filing" ? "Filing date" : "Hearing";
  const at = e.time ? ` at ${e.time}` : "";
  const dayBefore = new Date(ist(e.date, "09:00").getTime() - 24 * 3600 * 1000);
  const list = [
    { when: dayBefore, title: `${what} tomorrow`, body: `${e.title}${at} · ${e.where}` },
    { when: ist(e.date, "07:00"), title: `${what} today${at}`, body: `${e.title} · ${e.where}` },
  ];
  if (e.time) list.push({ when: new Date(ist(e.date, e.time).getTime() - 3600 * 1000), title: `${what} in 1 hour`, body: `${e.title} · ${e.where}` });
  return list.filter((r) => r.when.getTime() > Date.now());
}

let lastKey = "";

async function schedule(events: CalendarEvent[]) {
  const upcoming = events.filter((e) => e.status === "scheduled");
  const key = upcoming.map((e) => `${e.id}:${e.date}:${e.time}`).join("|");
  if (key === lastKey) return;
  lastKey = key;
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const e of upcoming) {
    for (const r of remindersFor(e)) {
      await Notifications.scheduleNotificationAsync({
        content: { title: r.title, body: r.body, data: { enquiryId: e.enquiryId } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.when },
      });
    }
  }
}

async function registerPush() {
  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const token = (await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined)).data;
    if (token) await savePushToken(token);
  } catch {
    // Push isn't available in Expo Go on Android, or without a network. Local reminders still work.
  }
}

/** Keeps the phone's reminders in step with the account's dates. Call once in each signed-in layout. */
export function useDeviceReminders() {
  const cal = useCalendar(Platform.OS !== "web");
  useEffect(() => {
    if (Platform.OS === "web") return;
    void (async () => {
      const perm = await Notifications.getPermissionsAsync();
      const ok = perm.granted || (perm.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
      if (!ok) return;
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("default", { name: "Case reminders", importance: Notifications.AndroidImportance.HIGH });
      }
      void registerPush();
    })().catch(() => {});
  }, []);
  useEffect(() => {
    if (Platform.OS === "web" || !cal.data) return;
    void schedule(cal.data.events).catch(() => {});
  }, [cal.data]);
}
