import { router } from "expo-router";
import { FlatList, Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { CaseSteps } from "@/components/CaseSteps";
import { QueryState } from "@/components/QueryState";
import { C, R, S } from "@/constants/theme";
import {
  HANDLING,
  STATUS_LABEL,
  stepsDone,
  useAssignedLawyer,
  useCases,
  useEnquiries,
  type Case,
  type Enquiry,
} from "@/lib/api";
import { formatMoney } from "@/lib/serviceCharge";

type Row = { kind: "assigned"; key: string; enquiry: Enquiry } | { kind: "case"; key: string; item: Case };

export default function Cases() {
  const cases = useCases();
  const enquiries = useEnquiries();

  const loading = cases.isLoading || enquiries.isLoading;
  const error = (!cases.data && cases.error) || (!enquiries.data && enquiries.error);
  if (loading || error) {
    return (
      <QueryState
        loading={loading}
        error={error || null}
        onRetry={() => {
          cases.refetch();
          enquiries.refetch();
        }}
      />
    );
  }

  // A request shows here only once the client has paid the aggregator fee for the assigned lawyer.
  // Closed cases (bail granted / rejected) go to Case history at the bottom.
  const paid = (enquiries.data ?? []).filter((e) => e.lawyerAssigned && e.aggregatorPaymentStatus === "paid");
  const rows: (Row | { kind: "header"; key: string })[] = [
    ...paid.filter((e) => !e.progress?.archived).map((e) => ({ kind: "assigned" as const, key: `e${e.id}`, enquiry: e })),
    ...(cases.data ?? []).map((c) => ({ kind: "case" as const, key: `c${c.id}`, item: c })),
    ...(paid.some((e) => e.progress?.archived) ? [{ kind: "header" as const, key: "history" }] : []),
    ...paid.filter((e) => e.progress?.archived).map((e) => ({ kind: "assigned" as const, key: `e${e.id}`, enquiry: e })),
  ];

  if (!rows.length) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>No cases yet</Text>
        <Text style={styles.emptyBody}>Once you pay the aggregator fee for your assigned lawyer, your case will show up here.</Text>
        <Button title="Go to my requests" variant="outline" onPress={() => router.push("/")} />
      </View>
    );
  }

  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => r.key}
      contentContainerStyle={{ padding: S.lg, gap: S.md }}
      refreshing={cases.isRefetching || enquiries.isRefetching}
      onRefresh={() => {
        cases.refetch();
        enquiries.refetch();
      }}
      renderItem={({ item }) =>
        item.kind === "header" ? (
          <Text style={[styles.id, { marginTop: S.md, letterSpacing: 2 }]}>CASE HISTORY</Text>
        ) : item.kind === "assigned" ? (
          <AssignedCard e={item.enquiry} />
        ) : (
          <CaseCard item={item.item} />
        )
      }
    />
  );
}

function AssignedCard({ e }: { e: Enquiry }) {
  const paid = e.aggregatorPaymentStatus === "paid";
  const assigned = useAssignedLawyer(e.id, paid);
  const lawyer = assigned.data?.lawyer;
  const open = () =>
    paid ? router.push({ pathname: "/case/[id]", params: { id: String(e.id) } }) : router.push({ pathname: "/matches/[id]", params: { id: String(e.id) } });
  const p = e.progress;

  return (
    <Pressable onPress={open} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
      <View style={styles.row}>
        <Text style={styles.id}>REQUEST #{e.id}</Text>
        <Text style={styles.status}>{p ? (p.outcome ? (p.outcome === "granted" ? "Bail granted" : "Bail rejected") : p.stageLabel) : "Lawyer assigned"}</Text>
      </View>
      <Text style={styles.title}>{e.practiceArea}</Text>
      <Text style={styles.sub}>
        {e.city}
        {e.courtName ? ` · ${e.courtName}` : ""}
      </Text>

      {paid ? (
        <View style={styles.box}>
          <Text style={styles.boxLabel}>YOUR LAWYER</Text>
          <Text style={styles.lawyer}>{lawyer?.name ?? (assigned.isLoading ? "Loading…" : "See details")}</Text>
          {e.handling ? <Text style={styles.sub}>{HANDLING[e.handling].title}</Text> : null}
          {lawyer?.phone ? (
            <Pressable onPress={() => void Linking.openURL(`tel:${lawyer.phone}`)} style={styles.call}>
              <Text style={styles.callText}>📞 Call {lawyer.phone}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {paid ? (
        p ? (
        <View style={{ marginTop: S.sm, gap: 4 }}>
          {p.nextHearing && !p.archived ? <Text style={styles.sub}>Next hearing: {p.nextHearing}</Text> : null}
          {p.action ? <Text style={styles.action}>● {p.action}</Text> : null}
          <Text style={styles.openText}>Open case →</Text>
        </View>
        ) : null
      ) : (
        <View style={styles.box}>
          <Text style={styles.sub}>
            Pay the aggregator fee (from {formatMoney(e.aggregatorFee ?? 0)}) to see your lawyer's name and mobile number.
          </Text>
          <Button title="See your lawyer" onPress={open} />
        </View>
      )}
      <Text style={styles.date}>{new Date(e.createdAt).toLocaleDateString("en-IN")}</Text>
    </Pressable>
  );
}

function CaseCard({ item }: { item: Case }) {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Text style={styles.id}>{item.id}</Text>
        <Text style={styles.status}>{STATUS_LABEL[item.status]}</Text>
      </View>
      <Text style={styles.title}>{item.title}</Text>
      <Text style={styles.sub}>
        {item.lawyerName} · {formatMoney(item.fee)}
      </Text>
      <Text style={styles.date}>{new Date(item.createdAt).toLocaleDateString("en-IN")}</Text>
      <View style={{ marginTop: S.sm }}>
        <CaseSteps done={stepsDone(item.status)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, justifyContent: "center", padding: S.xl, gap: S.md },
  emptyTitle: { color: C.text, fontSize: 22, fontWeight: "700", textAlign: "center" },
  emptyBody: { color: C.textDim, fontSize: 14, textAlign: "center", marginBottom: S.md },
  card: { backgroundColor: C.card, borderColor: C.cardBorder, borderWidth: 1, borderRadius: R.lg, padding: S.lg, gap: 4 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  id: { color: C.textFaint, fontSize: 12, letterSpacing: 1 },
  status: { color: C.success, fontSize: 12, fontWeight: "700" },
  title: { color: C.text, fontSize: 16, fontWeight: "700", marginTop: 4 },
  sub: { color: C.textDim, fontSize: 13 },
  date: { color: C.textFaint, fontSize: 12, marginTop: 4 },
  box: { marginTop: S.sm, padding: S.md, borderRadius: R.md, borderWidth: 1, borderColor: C.cardBorder, gap: S.sm },
  boxLabel: { color: C.textFaint, fontSize: 11, letterSpacing: 1.5 },
  lawyer: { color: C.text, fontSize: 17, fontWeight: "700" },
  call: { backgroundColor: C.accent, borderRadius: R.md, paddingVertical: 10, alignItems: "center" },
  callText: { color: "#000", fontWeight: "700" },
  action: { color: "#facc15", fontSize: 13, fontWeight: "700" },
  openText: { color: C.text, fontSize: 13, fontWeight: "700" },
});
