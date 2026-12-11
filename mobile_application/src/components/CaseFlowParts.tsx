// Pieces shared by the client's and the lawyer's case screens: steps, month calendar, time picker, documents.
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Linking, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";

import { C, R, S } from "@/constants/theme";
import type { FileLink, Flow } from "@/lib/api";

// ---------- Dates (India time, as 'YYYY-MM-DD' and 'HH:MM') ----------

export function todayIst() {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "01";
  return `${g("year")}-${g("month")}-${g("day")}`;
}

export const ymd = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export function prettyDate(date: string, time?: string | null) {
  const d = new Date(`${date}T00:00:00Z`);
  const day = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return time ? `${day}, ${prettyTime(time)}` : day;
}

export function prettyTime(time: string) {
  const [h, m] = time.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Month grid. Days with events get a dot. Days before `min` can't be picked. */
export function MonthCalendar({
  value,
  onChange,
  marks = {},
  min,
}: {
  value: string | null;
  onChange: (date: string) => void;
  marks?: Record<string, number>;
  min?: string;
}) {
  const start = value ?? todayIst();
  const [ym, setYm] = useState({ y: Number(start.slice(0, 4)), m: Number(start.slice(5, 7)) - 1 });
  const first = new Date(Date.UTC(ym.y, ym.m, 1)).getUTCDay(); // 0 = Sunday
  const days = new Date(Date.UTC(ym.y, ym.m + 1, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const today = todayIst();
  const move = (n: number) => setYm(({ y, m }) => ({ y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12 }));

  return (
    <View style={cs.cal}>
      <View style={cs.calHead}>
        <Pressable onPress={() => move(-1)} hitSlop={12} style={cs.calNav}>
          <Text style={cs.calNavText}>‹</Text>
        </Pressable>
        <Text style={cs.calTitle}>
          {MONTHS[ym.m]} {ym.y}
        </Text>
        <Pressable onPress={() => move(1)} hitSlop={12} style={cs.calNav}>
          <Text style={cs.calNavText}>›</Text>
        </Pressable>
      </View>
      <View style={cs.week}>
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <Text key={i} style={cs.weekDay}>
            {d}
          </Text>
        ))}
      </View>
      <View style={cs.grid}>
        {cells.map((d, i) => {
          if (d == null) return <View key={i} style={cs.cell} />;
          const date = ymd(ym.y, ym.m, d);
          const on = date === value;
          const off = !!min && date < min;
          return (
            <Pressable key={i} disabled={off} onPress={() => onChange(date)} style={cs.cell}>
              <View style={[cs.day, on && cs.dayOn, date === today && !on && cs.dayToday]}>
                <Text style={[cs.dayText, on && { color: C.onAccent, fontWeight: "800" }, off && { color: C.textFaint }]}>{d}</Text>
              </View>
              {marks[date] ? <View style={[cs.mark, on && { backgroundColor: C.onAccent }]} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Court times from 9:00 am to 6:00 pm, every 15 minutes. */
const TIMES = Array.from({ length: 37 }, (_, i) => {
  const mins = 9 * 60 + i * 15;
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
});

export function TimePicker({ value, onChange }: { value: string | null; onChange: (t: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm, paddingVertical: 2 }}>
      {TIMES.map((t) => {
        const on = t === value;
        return (
          <Pressable key={t} onPress={() => onChange(t)} style={[cs.chip, on && cs.chipOn]}>
            <Text style={[cs.chipText, on && { color: C.onAccent }]}>{prettyTime(t)}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// ---------- Steps ----------

const STEPS: { key: Flow["stage"]; label: string }[] = [
  { key: "vakalatnama", label: "Vakalatnama" },
  { key: "application", label: "Application" },
  { key: "dates", label: "Dates & fee" },
  { key: "hearing", label: "Hearing" },
  { key: "closed", label: "Result" },
];

export function FlowSteps({ flow }: { flow: Flow }) {
  const steps = flow.mode === "direct" ? STEPS.slice(2) : STEPS;
  const at = steps.findIndex((s) => s.key === flow.stage);
  return (
    <View style={cs.steps}>
      {steps.map((s, i) => {
        const done = i < at || flow.stage === "closed";
        const now = i === at && flow.stage !== "closed";
        return (
          <View key={s.key} style={cs.step}>
            <View style={[cs.stepDot, done && cs.stepDone, now && cs.stepNow]}>
              <Text style={[cs.stepNum, (done || now) && { color: C.onAccent }]}>{done ? "✓" : i + 1}</Text>
            </View>
            <Text style={[cs.stepLabel, (done || now) && { color: C.text }]} numberOfLines={1}>
              {s.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

// ---------- Documents ----------

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** A document with Open (read / print), Download and Share. */
export function FileActions({ file, label }: { file: FileLink; label?: string }) {
  const open = () => void WebBrowser.openBrowserAsync(file.url).catch(() => Linking.openURL(file.url));
  const download = () => void Linking.openURL(`${file.url}&download=1`);
  const share = () => void Share.share({ message: `${label ?? file.name}: ${file.url}`, url: file.url, title: label ?? file.name });
  return (
    <View style={cs.file}>
      <Text style={cs.fileName} numberOfLines={1}>
        📄 {label ?? file.name}
      </Text>
      <Text style={cs.small}>
        {file.name} · {kb(file.size)}
      </Text>
      <View style={cs.fileBtns}>
        <SmallButton title="Open / Print" onPress={open} />
        <SmallButton title="Download" onPress={download} />
        <SmallButton title="Share" onPress={share} />
      </View>
    </View>
  );
}

export function SmallButton({ title, onPress, primary, disabled }: { title: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [cs.sbtn, primary && cs.sbtnPrimary, (pressed || disabled) && { opacity: disabled ? 0.4 : 0.8 }]}>
      <Text style={[cs.sbtnText, primary && { color: C.onAccent }]}>{title}</Text>
    </Pressable>
  );
}

/** Pick one of a few options (radio list). */
export function Choice<T extends string>({ options, value, onChange }: { options: [T, string][]; value: T | null; onChange: (v: T) => void }) {
  return (
    <View style={{ gap: S.sm }}>
      {options.map(([k, label]) => {
        const on = value === k;
        return (
          <Pressable key={k} onPress={() => onChange(k)} style={[cs.opt, on && cs.optOn]} accessibilityRole="radio" accessibilityState={{ checked: on }}>
            <View style={[cs.radio, on && { borderColor: C.onAccent }]}>{on && <View style={cs.radioDot} />}</View>
            <Text style={[cs.optText, on && { color: C.onAccent }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Field(props: React.ComponentProps<typeof TextInput> & { label: string }) {
  const { label, style, ...rest } = props;
  return (
    <View style={{ gap: 6 }}>
      <Text style={cs.label}>{label}</Text>
      <TextInput placeholderTextColor={C.textFaint} style={[cs.input, rest.multiline && { minHeight: 80, textAlignVertical: "top" }, style]} {...rest} />
    </View>
  );
}

export const cs = StyleSheet.create({
  page: { padding: S.lg, gap: S.md, paddingBottom: S.xxl * 2 },
  card: { backgroundColor: C.card, borderColor: C.cardBorder, borderWidth: 1, borderRadius: R.lg, padding: S.lg, gap: S.md },
  cardActive: { borderColor: C.borderStrong },
  eyebrow: { color: C.textDim, fontSize: 11, letterSpacing: 3, fontWeight: "600" },
  h1: { color: C.text, fontSize: 24, fontWeight: "800" },
  h2: { color: C.text, fontSize: 17, fontWeight: "700" },
  body: { color: C.textDim, fontSize: 14, lineHeight: 20 },
  small: { color: C.textFaint, fontSize: 12, lineHeight: 17 },
  error: { color: "#f87171", fontSize: 13 },
  ok: { color: C.success, fontSize: 13, fontWeight: "700" },
  warn: { color: "#facc15", fontSize: 13, fontWeight: "700" },
  label: { color: C.textDim, fontSize: 12, letterSpacing: 0.5 },
  input: { borderWidth: 1, borderColor: C.borderStrong, borderRadius: R.md, padding: S.md, color: C.text, fontSize: 15, backgroundColor: "#0a0a0a" },
  row: { flexDirection: "row", alignItems: "center", gap: S.sm },
  kv: { flexDirection: "row", justifyContent: "space-between", gap: S.lg },
  key: { color: C.textFaint, fontSize: 13 },
  val: { color: C.text, fontSize: 13, flexShrink: 1, textAlign: "right" },
  // calendar
  cal: { borderWidth: 1, borderColor: C.cardBorder, borderRadius: R.md, padding: S.sm },
  calHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: S.xs, paddingBottom: S.sm },
  calNav: { paddingHorizontal: S.md, paddingVertical: S.xs },
  calNavText: { color: C.text, fontSize: 22 },
  calTitle: { color: C.text, fontSize: 15, fontWeight: "700" },
  week: { flexDirection: "row" },
  weekDay: { flex: 1, textAlign: "center", color: C.textFaint, fontSize: 11, paddingBottom: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, alignItems: "center", paddingVertical: 3, height: 44 },
  day: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  dayOn: { backgroundColor: C.accent },
  dayToday: { borderWidth: 1, borderColor: C.borderStrong },
  dayText: { color: C.text, fontSize: 14 },
  mark: { width: 5, height: 5, borderRadius: 3, backgroundColor: C.success, marginTop: 1 },
  chip: { borderWidth: 1, borderColor: C.borderStrong, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 8 },
  chipOn: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { color: C.text, fontSize: 13, fontWeight: "600" },
  // steps
  steps: { flexDirection: "row", justifyContent: "space-between" },
  step: { alignItems: "center", flex: 1, gap: 4 },
  stepDot: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: C.borderStrong, alignItems: "center", justifyContent: "center" },
  stepDone: { backgroundColor: C.success, borderColor: C.success },
  stepNow: { backgroundColor: C.accent, borderColor: C.accent },
  stepNum: { color: C.textDim, fontSize: 12, fontWeight: "700" },
  stepLabel: { color: C.textFaint, fontSize: 10 },
  // files
  file: { borderWidth: 1, borderColor: C.cardBorder, borderRadius: R.md, padding: S.md, gap: 4 },
  fileName: { color: C.text, fontSize: 14, fontWeight: "700" },
  fileBtns: { flexDirection: "row", flexWrap: "wrap", gap: S.sm, marginTop: S.xs },
  sbtn: { borderWidth: 1, borderColor: C.borderStrong, borderRadius: R.sm, paddingHorizontal: 12, paddingVertical: 8 },
  sbtnPrimary: { backgroundColor: C.accent, borderColor: C.accent },
  sbtnText: { color: C.text, fontSize: 13, fontWeight: "700" },
  // options
  opt: { flexDirection: "row", alignItems: "center", gap: S.md, borderWidth: 1, borderColor: C.borderStrong, borderRadius: R.md, padding: S.md },
  optOn: { backgroundColor: C.accent, borderColor: C.accent },
  optText: { color: C.text, fontSize: 14, fontWeight: "600", flexShrink: 1 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: C.borderStrong, alignItems: "center", justifyContent: "center" },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.onAccent },
});
