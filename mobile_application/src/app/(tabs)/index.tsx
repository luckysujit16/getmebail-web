import { router } from "expo-router";
import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { CaseRequestForm } from "@/components/CaseRequestForm";
import { QueryState } from "@/components/QueryState";
import { C, R, S } from "@/constants/theme";
import { CALL_TIMES, ENQUIRY_STATUS_LABEL, errorMessage, useEnquiries, usePayEnquiry, useUnlockLawyers, type Enquiry } from "@/lib/api";
import { formatMoney } from "@/lib/serviceCharge";
import { useSession } from "@/lib/session";

/**
 * Client home. New clients go straight into the case request (area of law, city, court).
 * After that they see their requests and their status while our team calls them.
 */
export default function Home() {
  const client = useSession((s) => s.client);
  const enquiries = useEnquiries();
  const [mode, setMode] = useState<"auto" | "form" | "list">("auto");
  const [justSent, setJustSent] = useState<Enquiry | null>(null);
  const pay = usePayEnquiry();
  const [payError, setPayError] = useState<string | null>(null);
  const unlock = useUnlockLawyers();
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const openMatches = (id: number) => router.push({ pathname: "/matches/[id]", params: { id: String(id) } });

  if (enquiries.isLoading || (enquiries.error && !enquiries.data)) {
    return <QueryState loading={enquiries.isLoading} error={enquiries.error} onRetry={() => enquiries.refetch()} />;
  }

  const list = enquiries.data ?? [];
  const showForm = mode === "form" || (mode === "auto" && list.length === 0);

  if (showForm) {
    return (
      <CaseRequestForm
        onCancel={list.length ? () => setMode("list") : undefined}
        previousCount={list.length}
        onDone={(e) => {
          setJustSent(e.paymentStatus === "paid" ? e : null);
          setMode("list");
        }}
      />
    );
  }

  const phone = client?.phone?.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");

  return (
    <ScrollView
      contentContainerStyle={styles.page}
      refreshControl={<RefreshControl tintColor={C.text} refreshing={enquiries.isRefetching} onRefresh={() => void enquiries.refetch()} />}>
      {justSent ? (
        <View style={[styles.card, { borderColor: C.success }]}>
          <Text style={styles.h2}>Thank you, we got your request</Text>
          <Text style={styles.body}>
            Our team will call you{phone ? ` on ${phone}` : ""}
            {justSent.callTime ? ` in the ${CALL_TIMES[justSent.callTime].label.toLowerCase()} (${CALL_TIMES[justSent.callTime].hours})` : ""} to understand your {justSent.practiceArea.toLowerCase()} case in{" "}
            {justSent.city} and suggest the right lawyer.
          </Text>
        </View>
      ) : (
        <View>
          <Text style={styles.eyebrow}>WELCOME{client?.name ? `, ${client.name.split(" ")[0].toUpperCase()}` : ""}</Text>
          <Text style={styles.h1}>Your case requests</Text>
          <Text style={styles.body}>All your requests, newest first.</Text>
        </View>
      )}

      {justSent && <Text style={[styles.h2, { marginTop: S.sm }]}>All your requests</Text>}
      {list.map((e) => (
        <View key={e.id} style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.id}>REQUEST #{e.id}</Text>
            <Text style={[styles.status, (e.status === "closed" || e.paymentStatus !== "paid") && { color: C.textFaint }]}>
              {e.paymentStatus !== "paid" ? "Payment pending" : ENQUIRY_STATUS_LABEL[e.status]}
            </Text>
          </View>
          <Text style={styles.title}>{e.practiceArea}</Text>
          <Text style={styles.sub}>
            {e.city} · {e.courtName || e.court}
          </Text>
          {e.details ? <Text style={styles.sub}>{e.details}</Text> : null}
          {e.callTime ? (
            <Text style={styles.sub}>
              Call me: {CALL_TIMES[e.callTime].label}, {CALL_TIMES[e.callTime].hours}
            </Text>
          ) : null}
          <Text style={styles.date}>
            {new Date(e.createdAt).toLocaleDateString("en-IN")}
            {e.fee > 0 ? ` · Consultation fee ${formatMoney(e.fee)}${e.paymentStatus === "paid" ? " paid" : ""}` : ""}
          </Text>
          {e.paymentStatus !== "paid" && (
            <View style={{ marginTop: S.sm, gap: S.xs }}>
              <Button
                title={pay.isPending && pay.variables === e.id ? "Please wait…" : `Pay ${formatMoney(e.fee)} to book the call`}
                disabled={pay.isPending}
                onPress={() => {
                  setPayError(null);
                  pay.mutate(e.id, { onError: (err) => setPayError(errorMessage(err)) });
                }}
              />
              {payError && pay.variables === e.id ? <Text style={styles.error}>{payError}</Text> : null}
            </View>
          )}
          {e.paymentStatus === "paid" && e.budget != null && (
            <View style={styles.matchBox}>
              <Text style={styles.matchTitle}>Lawyers for your budget</Text>
              <Text style={styles.sub}>
                In {e.city}, {formatMoney(e.budgetMin ?? 0)} – {formatMoney(e.budgetMax ?? 0)}, best ranked first (up to 5)
              </Text>
              {e.listPaymentStatus === "paid" ? (
                <Button title="See your lawyers" onPress={() => openMatches(e.id)} />
              ) : (
                <>
                  <Button
                    title={unlock.isPending && unlock.variables === e.id ? "Please wait…" : `Pay ${formatMoney(e.listFee ?? 0)} to see lawyers`}
                    disabled={unlock.isPending}
                    onPress={() => {
                      setUnlockError(null);
                      unlock.mutate(e.id, { onSuccess: () => openMatches(e.id), onError: (err) => setUnlockError(errorMessage(err)) });
                    }}
                  />
                  <Text style={styles.small}>Test mode: no money is charged yet.</Text>
                </>
              )}
              {unlockError && unlock.variables === e.id ? <Text style={styles.error}>{unlockError}</Text> : null}
            </View>
          )}
        </View>
      ))}

      <Button
        title="Tell us about another case"
        variant="outline"
        onPress={() => {
          setJustSent(null);
          setMode("form");
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: S.lg, gap: S.md, paddingBottom: S.xxl },
  eyebrow: { color: C.textDim, fontSize: 11, letterSpacing: 3, fontWeight: "600" },
  h1: { color: C.text, fontSize: 28, fontWeight: "800", marginTop: S.xs },
  h2: { color: C.text, fontSize: 18, fontWeight: "700" },
  body: { color: C.textDim, fontSize: 14, lineHeight: 20 },
  card: { backgroundColor: C.card, borderColor: C.cardBorder, borderWidth: 1, borderRadius: R.lg, padding: S.lg, gap: 4 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: S.md },
  id: { color: C.textFaint, fontSize: 12, letterSpacing: 1 },
  status: { color: C.success, fontSize: 12, fontWeight: "700", flexShrink: 1, textAlign: "right" },
  title: { color: C.text, fontSize: 16, fontWeight: "700", marginTop: 4 },
  sub: { color: C.textDim, fontSize: 13 },
  date: { color: C.textFaint, fontSize: 12, marginTop: 4 },
  error: { color: "#f87171", fontSize: 13 },
  small: { color: C.textFaint, fontSize: 12 },
  matchBox: { marginTop: S.md, paddingTop: S.md, borderTopColor: C.cardBorder, borderTopWidth: 1, gap: S.sm },
  matchTitle: { color: C.text, fontSize: 15, fontWeight: "700" },
});
