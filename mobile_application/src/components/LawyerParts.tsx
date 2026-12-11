// Pieces shared by the lawyer's tabs (Clients, Fees, Profile).
import { router } from "expo-router";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { C, R, S } from "@/constants/theme";
import type { LawyerClient } from "@/lib/api";
import { formatMoney } from "@/lib/serviceCharge";

export const APPROVAL = {
  pending: {
    title: "Waiting for approval",
    body: "We're checking your Bar Council enrolment. Our team can assign you clients once it's approved, usually within a day.",
    color: "#facc15",
  },
  active: {
    title: "Approved and active",
    body: "Our team can now assign you clients in your city. Their details appear here once they pay.",
    color: C.success,
  },
  suspended: { title: "Account suspended", body: "You won't be assigned new clients. Please contact GetMeBail support.", color: "#f87171" },
} as const;

export function KV({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <View style={ls.kv}>
      <Text style={ls.key}>{k}</Text>
      <Text style={[ls.val, bold && { fontWeight: "700" }]}>{v || "—"}</Text>
    </View>
  );
}

export function ClientCard({ c }: { c: LawyerClient }) {
  const phone = c.clientPhone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");
  const rows: [string, string][] = [
    ["Area of law", c.practiceArea],
    ["City", c.city],
    ["Court", [c.court, c.courtName].filter(Boolean).join(" · ")],
    ["Handled", c.handling ? (c.handling === "getmebail" ? "Through GetMeBail" : "Personally by the client") : ""],
    ["Your case fee", formatMoney(c.caseFee)],
    ["You receive", formatMoney(c.youReceive)],
    ["Assigned", c.paidAt ? new Date(c.paidAt).toLocaleDateString("en-IN") : ""],
  ];
  return (
    <View style={ls.card}>
      <View style={ls.kv}>
        <Text style={ls.h2}>{c.clientName || "Client"}</Text>
        <Text style={ls.key}>REQUEST #{c.requestId}</Text>
      </View>
      {c.details ? <Text style={ls.body}>{c.details}</Text> : null}
      {rows.filter(([, v]) => v).map(([k, v]) => <KV key={k} k={k} v={v} />)}
      {c.clientPhone ? (
        <Pressable onPress={() => void Linking.openURL(`tel:${c.clientPhone}`)} style={({ pressed }) => [ls.call, pressed && { opacity: 0.8 }]}>
          <Text style={ls.callText}>📞 Call {phone}</Text>
        </Pressable>
      ) : null}
      {c.clientEmail ? <Text style={ls.small}>Email: {c.clientEmail}</Text> : null}
      {c.progress && (
        <View style={ls.progress}>
          <View style={ls.kv}>
            <Text style={ls.key}>Case stage</Text>
            <Text style={ls.val}>{c.progress.outcome ? (c.progress.outcome === "granted" ? "Bail granted" : "Bail rejected") : c.progress.stageLabel}</Text>
          </View>
          {c.progress.nextHearing && !c.progress.archived ? <KV k="Next hearing" v={c.progress.nextHearing} /> : null}
          {c.progress.action ? <Text style={ls.action}>● {c.progress.action}</Text> : null}
          <Pressable
            onPress={() => router.push({ pathname: "/lawyer-case/[id]", params: { id: String(c.requestId) } })}
            style={({ pressed }) => [ls.open, pressed && { opacity: 0.8 }]}>
            <Text style={ls.openText}>Open case →</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export const ls = StyleSheet.create({
  page: { padding: S.lg, gap: S.lg, paddingBottom: S.xxl },
  card: { backgroundColor: C.card, borderColor: C.cardBorder, borderWidth: 1, borderRadius: R.lg, padding: S.lg, gap: S.md },
  row: { flexDirection: "row", alignItems: "center", gap: S.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  h2: { color: C.text, fontSize: 17, fontWeight: "700", flexShrink: 1 },
  body: { color: C.textDim, fontSize: 14, lineHeight: 20 },
  small: { color: C.textDim, fontSize: 12, lineHeight: 18 },
  kv: { flexDirection: "row", justifyContent: "space-between", gap: S.lg },
  key: { color: C.textFaint, fontSize: 13 },
  val: { color: C.text, fontSize: 13, flexShrink: 1, textAlign: "right" },
  call: { backgroundColor: C.accent, borderRadius: R.md, paddingVertical: 12, alignItems: "center", marginTop: S.xs },
  callText: { color: "#000", fontWeight: "700" },
  status: { color: C.text, fontSize: 12, fontWeight: "700" },
  progress: { borderTopWidth: 1, borderTopColor: C.cardBorder, paddingTop: S.md, gap: S.sm },
  action: { color: "#facc15", fontSize: 13, fontWeight: "700" },
  open: { borderWidth: 1, borderColor: C.borderStrong, borderRadius: R.md, paddingVertical: 10, alignItems: "center" },
  openText: { color: C.text, fontWeight: "700" },
});
