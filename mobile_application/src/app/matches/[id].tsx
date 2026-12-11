import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { LawyerCard } from "@/components/LawyerCard";
import { QueryState } from "@/components/QueryState";
import { ReviewBox } from "@/components/ReviewBox";
import { C, R, S } from "@/constants/theme";
import { errorMessage, HANDLING, useAssignedLawyer, useEnquiries, usePayAggregator, type Enquiry, type Handling } from "@/lib/api";
import { formatMoney } from "@/lib/serviceCharge";

/**
 * The lawyer our team assigned to a case request.
 * Before paying: the client chooses GetMeBail handling (2x aggregator fee) or personal (1x) and pays.
 * After paying: the lawyer's profile, mobile number with a Call button, and the review button.
 */
export default function YourLawyer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const enquiryId = Number(id);
  const list = useEnquiries();
  const enquiry = list.data?.find((e) => e.id === enquiryId);
  const paid = enquiry?.aggregatorPaymentStatus === "paid";
  const assigned = useAssignedLawyer(enquiryId, paid);

  if (list.isLoading || (paid && assigned.isLoading) || list.error || (paid && assigned.error)) {
    const error = list.error ?? assigned.error;
    return <QueryState loading={list.isLoading || assigned.isLoading} error={error} onRetry={() => (list.error ? list.refetch() : assigned.refetch())} />;
  }
  if (!enquiry || !enquiry.lawyerAssigned) {
    return (
      <View style={styles.page}>
        <Stack.Screen options={{ title: "Your lawyer" }} />
        <Text style={styles.h2}>No lawyer assigned yet</Text>
        <Text style={styles.body}>Our team will assign one after your call. You'll see it on your request.</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title: "Your lawyer" }} />
      <View>
        <Text style={styles.eyebrow}>{enquiry.practiceArea.toUpperCase()} · {enquiry.city.toUpperCase()}</Text>
        <Text style={styles.h1}>{paid ? "Your lawyer" : "A lawyer is assigned"}</Text>
      </View>
      {paid ? <Unlocked enquiry={enquiry} data={assigned.data} /> : <ChooseAndPay enquiry={enquiry} />}
    </ScrollView>
  );
}

function ChooseAndPay({ enquiry }: { enquiry: Enquiry }) {
  const pay = usePayAggregator(enquiry.id);
  const [choice, setChoice] = useState<Handling | null>(null);
  const fee = enquiry.aggregatorFee ?? 0;
  const amount = choice ? fee * HANDLING[choice].multiplier : 0;

  return (
    <>
      <Text style={styles.body}>
        Our team picked a lawyer for your case. Before you see their name and number, tell us how you want to go ahead.
      </Text>
      {(Object.keys(HANDLING) as Handling[]).map((h) => {
        const on = choice === h;
        return (
          <Pressable
            key={h}
            onPress={() => setChoice(h)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            style={({ pressed }) => [styles.option, on && styles.optionOn, pressed && { opacity: 0.85 }]}>
            <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.optionTitle, on && { color: C.onAccent }]}>{HANDLING[h].title}</Text>
              <Text style={[styles.optionBody, on && { color: "rgba(0,0,0,0.65)" }]}>{HANDLING[h].body}</Text>
            </View>
            <View style={{ alignItems: "flex-end" }}>
              <Text style={[styles.price, on && { color: C.onAccent }]}>{formatMoney(fee * HANDLING[h].multiplier)}</Text>
              <Text style={[styles.optionBody, on && { color: "rgba(0,0,0,0.65)" }]}>{HANDLING[h].multiplier}× fee</Text>
            </View>
          </Pressable>
        );
      })}
      {pay.error && <Text style={styles.error}>{errorMessage(pay.error)}</Text>}
      <Button
        title={pay.isPending ? "Please wait…" : choice ? `Pay ${formatMoney(amount)} and see my lawyer` : "Choose an option above"}
        disabled={!choice || pay.isPending}
        onPress={() => choice && pay.mutate(choice)}
      />
      <Text style={styles.small}>Aggregator fee for this lawyer: {formatMoney(fee)}. Test mode: no money is charged yet.</Text>
    </>
  );
}

function Unlocked({ enquiry, data }: { enquiry: Enquiry; data: ReturnType<typeof useAssignedLawyer>["data"] }) {
  const l = data?.lawyer;
  if (!l) return <Text style={styles.body}>This lawyer is no longer listed. Our team will call you.</Text>;
  return (
    <>
      {enquiry.handling && (
        <View style={styles.paidNote}>
          <Text style={styles.paidTitle}>{HANDLING[enquiry.handling].title}</Text>
          <Text style={styles.optionBody}>Paid {formatMoney(enquiry.aggregatorPaid ?? 0)}</Text>
        </View>
      )}
      <LawyerCard lawyer={l} area={enquiry.practiceArea} />
      {l.phone ? (
        <Pressable onPress={() => void Linking.openURL(`tel:${l.phone}`)} style={({ pressed }) => [styles.call, pressed && { opacity: 0.8 }]}>
          <Text style={styles.callLabel}>Call {l.name.split(" ")[0]}</Text>
          <Text style={styles.callNumber}>{l.phone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2")}</Text>
        </Pressable>
      ) : (
        <Text style={styles.small}>Mobile number not available yet. Our team will share it.</Text>
      )}
      <Button title="Open your case →" onPress={() => router.push({ pathname: "/case/[id]", params: { id: String(enquiry.id) } })} />
      <ReviewBox enquiryId={enquiry.id} lawyerId={l.id} lawyerName={l.name} review={l.myReview} />
    </>
  );
}

const styles = StyleSheet.create({
  page: { padding: S.lg, gap: S.md, paddingBottom: S.xxl },
  eyebrow: { color: C.textDim, fontSize: 11, letterSpacing: 3, fontWeight: "600" },
  h1: { color: C.text, fontSize: 26, fontWeight: "800", marginTop: S.xs },
  h2: { color: C.text, fontSize: 18, fontWeight: "700" },
  body: { color: C.textDim, fontSize: 14, lineHeight: 20 },
  small: { color: C.textFaint, fontSize: 12 },
  error: { color: "#f87171", fontSize: 13 },
  option: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.md,
    borderWidth: 1,
    borderColor: C.borderStrong,
    borderRadius: R.md,
    padding: S.lg,
    backgroundColor: C.card,
  },
  optionOn: { backgroundColor: C.accent, borderColor: C.accent },
  optionTitle: { color: C.text, fontSize: 15, fontWeight: "700" },
  optionBody: { color: C.textDim, fontSize: 12, lineHeight: 17 },
  price: { color: C.text, fontSize: 17, fontWeight: "800" },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: C.borderStrong, alignItems: "center", justifyContent: "center" },
  radioOn: { borderColor: C.onAccent },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.onAccent },
  paidNote: { borderWidth: 1, borderColor: C.success, borderRadius: R.md, padding: S.md, gap: 2 },
  paidTitle: { color: C.success, fontSize: 14, fontWeight: "700" },
  call: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: C.accent,
    borderRadius: R.md,
    paddingVertical: 12,
    paddingHorizontal: S.lg,
  },
  callLabel: { color: C.onAccent, fontSize: 15, fontWeight: "700" },
  callNumber: { color: C.onAccent, fontSize: 15, fontWeight: "600", letterSpacing: 0.5 },
});
