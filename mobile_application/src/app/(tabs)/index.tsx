import { router } from "expo-router";
import { useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { CaseRequestForm } from "@/components/CaseRequestForm";
import { QueryState } from "@/components/QueryState";
import { C, R, S } from "@/constants/theme";
import { CALL_TIMES, ENQUIRY_STATUS_LABEL, errorMessage, HANDLING, useEnquiries, usePayEnquiry, type Enquiry } from "@/lib/api";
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
  const openLawyer = (id: number) => router.push({ pathname: "/matches/[id]", params: { id: String(id) } });

  if (enquiries.isLoading || (enquiries.error && !enquiries.data)) {
    return <QueryState loading={enquiries.isLoading} error={enquiries.error} onRetry={() => enquiries.refetch()} />;
  }

  const all = enquiries.data ?? [];
  // Once the client pays the aggregator fee, the request moves to the My Cases tab.
  const list = all.filter((e) => !(e.lawyerAssigned && e.aggregatorPaymentStatus === "paid"));
  const movedCount = all.length - list.length;
  const showForm = mode === "form" || (mode === "auto" && all.length === 0);

  if (showForm) {
    return (
      <CaseRequestForm
        onCancel={all.length ? () => setMode("list") : undefined}
        previousCount={all.length}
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
          <Text style={styles.body}>All your open requests, newest first.</Text>
        </View>
      )}

      {justSent && <Text style={[styles.h2, { marginTop: S.sm }]}>All your requests</Text>}
      {movedCount > 0 && (
        <View style={styles.card}>
          <Text style={styles.h2}>
            {movedCount === 1 ? "1 case is" : `${movedCount} cases are`} in My Cases
          </Text>
          <Text style={styles.body}>{list.length ? "Your lawyer's details are there." : "No other open requests. Your lawyer's details are in My Cases."}</Text>
          <Button title="Go to My Cases" variant="outline" onPress={() => router.push("/cases")} />
        </View>
      )}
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
          {e.paymentStatus === "paid" && e.status === "contacted" && !e.lawyerAssigned && (
            <Text style={[styles.sub, { marginTop: S.sm }]}>Our team is choosing the right lawyer for your case.</Text>
          )}
          {e.paymentStatus === "paid" && e.lawyerAssigned && (
            <View style={styles.matchBox}>
              {e.aggregatorPaymentStatus === "paid" ? (
                <>
                  <Text style={styles.matchTitle}>Your lawyer is ready</Text>
                  {e.handling ? <Text style={styles.sub}>{HANDLING[e.handling].title}</Text> : null}
                  <Button title="See your lawyer" onPress={() => openLawyer(e.id)} />
                </>
              ) : (
                <>
                  <Text style={styles.matchTitle}>We've assigned a lawyer to your case</Text>
                  <Text style={styles.sub}>
                    Choose how you want to go ahead and pay the aggregator fee (from {formatMoney(e.aggregatorFee ?? 0)}) to see your lawyer's
                    name and mobile number.
                  </Text>
                  <Button title="See your lawyer" onPress={() => openLawyer(e.id)} />
                </>
              )}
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
