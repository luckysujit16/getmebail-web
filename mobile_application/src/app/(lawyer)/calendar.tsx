import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, Share, Text, View } from "react-native";

import { cs, MonthCalendar, prettyDate, prettyTime, SmallButton, todayIst } from "@/components/CaseFlowParts";
import { QueryState } from "@/components/QueryState";
import { C } from "@/constants/theme";
import { useCalendar, type CalendarEvent } from "@/lib/api";

/** The lawyer's own calendar of filing and hearing dates, with a link to keep them in Google Calendar too. */
export default function LawyerCalendar() {
  const cal = useCalendar();
  const [day, setDay] = useState(todayIst());
  const events = useMemo(() => (cal.data?.events ?? []).filter((e) => e.status !== "replaced"), [cal.data]);
  const marks = useMemo(() => {
    const m: Record<string, number> = {};
    events.filter((e) => e.status === "scheduled").forEach((e) => (m[e.date] = (m[e.date] ?? 0) + 1));
    return m;
  }, [events]);
  if (!cal.data) return <QueryState loading={cal.isLoading} error={cal.error} onRetry={() => cal.refetch()} />;

  const today = todayIst();
  const onDay = events.filter((e) => e.date === day);
  const upcoming = events.filter((e) => e.status === "scheduled" && e.date >= today).slice(0, 20);

  return (
    <ScrollView
      contentContainerStyle={cs.page}
      refreshControl={<RefreshControl tintColor={C.text} refreshing={cal.isRefetching} onRefresh={() => void cal.refetch()} />}>
      <Text style={cs.h1}>Calendar</Text>
      <MonthCalendar value={day} onChange={setDay} marks={marks} />
      <View style={cs.card}>
        <Text style={cs.h2}>{prettyDate(day)}</Text>
        {onDay.length === 0 ? <Text style={cs.body}>Nothing on this day.</Text> : onDay.map((e) => <EventRow key={e.id} e={e} />)}
      </View>
      <View style={cs.card}>
        <Text style={cs.h2}>Upcoming</Text>
        {upcoming.length === 0 ? <Text style={cs.body}>No upcoming dates.</Text> : upcoming.map((e) => <EventRow key={e.id} e={e} showDate />)}
      </View>
      {cal.data.feedUrl && (
        <View style={cs.card}>
          <Text style={cs.h2}>Google Calendar</Text>
          <Text style={cs.body}>
            Keep every filing and hearing date in your Google Calendar automatically. Share this link to yourself, then in Google Calendar on a computer
            choose Other calendars → + → From URL, and paste it. New and changed dates show up there on their own.
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <SmallButton primary title="Share calendar link" onPress={() => void Share.share({ message: cal.data!.feedUrl! })} />
            <SmallButton title="Open Google Calendar" onPress={() => void Linking.openURL("https://calendar.google.com/calendar/r/settings/addbyurl")} />
          </View>
          <Text style={cs.small}>Keep this link private: anyone with it can see your case dates.</Text>
        </View>
      )}
    </ScrollView>
  );
}

function EventRow({ e, showDate }: { e: CalendarEvent; showDate?: boolean }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: "/lawyer-case/[id]", params: { id: String(e.enquiryId) } })}
      style={({ pressed }) => [{ gap: 2, paddingVertical: 4 }, pressed && { opacity: 0.7 }]}>
      <Text style={[cs.body, { color: C.text, fontWeight: "700" }]}>
        {showDate ? `${prettyDate(e.date)}${e.time ? `, ${prettyTime(e.time)}` : ""}` : e.time ? prettyTime(e.time) : "All day"} · {e.title}
      </Text>
      <Text style={cs.small}>
        {e.where}
        {e.status !== "scheduled" ? " · updated" : ""}
      </Text>
      <Text style={[cs.small, { color: C.textDim }]} onPress={() => void Linking.openURL(e.googleUrl)}>
        + Add to Google Calendar
      </Text>
    </Pressable>
  );
}
