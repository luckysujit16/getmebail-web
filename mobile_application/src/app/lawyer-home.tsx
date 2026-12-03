import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Logo } from "@/components/Logo";
import { QueryState } from "@/components/QueryState";
import { C, R, S } from "@/constants/theme";
import { signOut, STATUS_LABEL, useLawyerHome } from "@/lib/api";
import { formatMoney, tierFor } from "@/lib/serviceCharge";
import { useSession } from "@/lib/session";

const APPROVAL = {
  pending: {
    title: "Waiting for approval",
    body: "We're checking your Bar Council enrolment. Clients will see your profile once it's approved, usually within a day.",
    color: "#facc15",
  },
  active: { title: "Approved and listed", body: "Clients can find you and book cases with you.", color: C.success },
  suspended: { title: "Account suspended", body: "Your profile is hidden from clients. Please contact GetMeBail support.", color: "#f87171" },
} as const;

/** Home for lawyers: approval status, their listing, and cases booked with them. */
export default function LawyerHome() {
  const insets = useSafeAreaInsets();
  const saved = useSession((s) => s.lawyer);
  const home = useLawyerHome();
  const lawyer = home.data?.lawyer ?? saved;

  if (!lawyer) {
    return (
      <View style={{ flex: 1, paddingTop: insets.top + S.xl }}>
        <QueryState loading={home.isLoading} error={home.error} onRetry={() => home.refetch()} />
      </View>
    );
  }

  const approval = APPROVAL[lawyer.status];
  const tier = tierFor(lawyer.serviceCharge);
  const payout = Math.round(lawyer.fee * (1 - lawyer.serviceCharge / 100));
  const cases = home.data?.cases ?? [];

  return (
    <ScrollView
      contentContainerStyle={{ padding: S.lg, gap: S.lg, paddingTop: insets.top + S.lg, paddingBottom: insets.bottom + S.xl }}
      refreshControl={<RefreshControl tintColor={C.text} refreshing={home.isRefetching} onRefresh={() => void home.refetch()} />}>
      <View style={styles.top}>
        <Logo size={28} />
      </View>

      <View>
        <Text style={styles.eyebrow}>LAWYER ACCOUNT</Text>
        <Text style={styles.h1}>Hello, {lawyer.name.split(" ")[0]}</Text>
      </View>

      <View style={[styles.card, { borderColor: approval.color }]}>
        <View style={styles.row}>
          <View style={[styles.dot, { backgroundColor: approval.color }]} />
          <Text style={styles.h2}>{approval.title}</Text>
        </View>
        <Text style={styles.body}>{approval.body}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Your listing</Text>
        {[
          ["Title", lawyer.title],
          ["City", lawyer.city],
          ["Practice areas", lawyer.practiceAreas.join(", ")],
          ["Experience", `${lawyer.experience} years`],
          ["Bar Council no.", lawyer.barCouncilNo],
          ["Mobile", lawyer.phone],
          ["Email", lawyer.email],
        ].map(([k, v]) => (
          <View key={k} style={styles.kv}>
            <Text style={styles.key}>{k}</Text>
            <Text style={styles.val}>{v || "—"}</Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Fee and ranking</Text>
        <View style={styles.kv}>
          <Text style={styles.key}>Case fee (client pays)</Text>
          <Text style={styles.val}>{formatMoney(lawyer.fee)}</Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.key}>Aggregator service charge</Text>
          <Text style={styles.val}>
            {lawyer.serviceCharge}% ({formatMoney(lawyer.fee - payout)})
          </Text>
        </View>
        <View style={styles.kv}>
          <Text style={styles.key}>You receive per case</Text>
          <Text style={[styles.val, { fontWeight: "700" }]}>{formatMoney(payout)}</Text>
        </View>
        <Text style={styles.small}>
          {tier.name} ranking: {tier.description}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.h2}>Your cases</Text>
        {home.isLoading ? (
          <Text style={styles.body}>Loading…</Text>
        ) : home.error ? (
          <QueryState loading={false} error={home.error} onRetry={() => home.refetch()} />
        ) : cases.length === 0 ? (
          <Text style={styles.body}>
            {lawyer.status === "active" ? "No cases yet. New bookings will show up here." : "Cases will show up here once you're approved."}
          </Text>
        ) : (
          cases.map((c) => (
            <View key={c.id} style={styles.case}>
              <View style={styles.kv}>
                <Text style={styles.key}>{c.id}</Text>
                <Text style={styles.status}>{STATUS_LABEL[c.status]}</Text>
              </View>
              <Text style={styles.caseTitle}>{c.title}</Text>
              <Text style={styles.small}>Client: {c.clientName}</Text>
              <Text style={styles.small}>
                Fee {formatMoney(c.fee)} · service charge {formatMoney(c.serviceChargeAmount)} · you receive {formatMoney(c.payout)}
              </Text>
            </View>
          ))
        )}
      </View>

      <Button title="Sign out" variant="outline" onPress={() => void signOut()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  top: { alignItems: "flex-start" },
  eyebrow: { color: C.textDim, fontSize: 11, letterSpacing: 3, fontWeight: "600" },
  h1: { color: C.text, fontSize: 28, fontWeight: "800", marginTop: S.xs },
  card: { backgroundColor: C.card, borderColor: C.cardBorder, borderWidth: 1, borderRadius: R.lg, padding: S.lg, gap: S.md },
  row: { flexDirection: "row", alignItems: "center", gap: S.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  h2: { color: C.text, fontSize: 17, fontWeight: "700" },
  body: { color: C.textDim, fontSize: 14, lineHeight: 20 },
  small: { color: C.textDim, fontSize: 12, lineHeight: 18 },
  kv: { flexDirection: "row", justifyContent: "space-between", gap: S.lg },
  key: { color: C.textFaint, fontSize: 13 },
  val: { color: C.text, fontSize: 13, flexShrink: 1, textAlign: "right" },
  case: { borderTopColor: C.cardBorder, borderTopWidth: 1, paddingTop: S.md, gap: S.xs },
  caseTitle: { color: C.text, fontSize: 15, fontWeight: "600" },
  status: { color: C.text, fontSize: 12, fontWeight: "700" },
});
