import { Stack, useLocalSearchParams } from "expo-router";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { LawyerCard } from "@/components/LawyerCard";
import { ReviewBox } from "@/components/ReviewBox";
import { QueryState } from "@/components/QueryState";
import { C, R, S } from "@/constants/theme";
import { useMatchedLawyers } from "@/lib/api";
import { formatMoney } from "@/lib/serviceCharge";

/** Up to 5 lawyers in the case city matching the area of law and budget, best ranked first. */
export default function Matches() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useMatchedLawyers(Number(id));

  if (q.isLoading || q.error) {
    return <QueryState loading={q.isLoading} error={q.error} onRetry={() => q.refetch()} />;
  }
  const { enquiry, lawyers } = q.data!;

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title: "Your lawyers" }} />
      <View>
        <Text style={styles.eyebrow}>{enquiry.practiceArea.toUpperCase()}</Text>
        <Text style={styles.h1}>Lawyers for your case</Text>
        <Text style={styles.body}>
          In {enquiry.city}, fee between {formatMoney(enquiry.budgetMin ?? 0)} and {formatMoney(enquiry.budgetMax ?? 0)}. Best ranked first.
        </Text>
      </View>
      {lawyers.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.h2}>No lawyers in your city and range right now</Text>
          <Text style={styles.body}>Our team will call you to adjust the budget or suggest a lawyer.</Text>
        </View>
      ) : (
        lawyers.map((l, i) => (
          <View key={l.id} style={styles.item}>
            {i > 0 && <View style={styles.separator} />}
            <Text style={styles.rank}>#{i + 1}</Text>
            <LawyerCard lawyer={l} />
            {l.phone ? (
              <Pressable onPress={() => void Linking.openURL(`tel:${l.phone}`)} style={({ pressed }) => [styles.call, pressed && { opacity: 0.8 }]}>
                <Text style={styles.callLabel}>Call {l.name.split(" ")[0]}</Text>
                <Text style={styles.callNumber}>{l.phone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2")}</Text>
              </Pressable>
            ) : (
              <Text style={styles.noPhone}>Mobile number not available yet. Our team will share it.</Text>
            )}
            <ReviewBox enquiryId={enquiry.id} lawyerId={l.id} lawyerName={l.name} review={l.myReview} />
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: S.lg, gap: S.md, paddingBottom: S.xxl },
  eyebrow: { color: C.textDim, fontSize: 11, letterSpacing: 3, fontWeight: "600" },
  h1: { color: C.text, fontSize: 26, fontWeight: "800", marginTop: S.xs },
  h2: { color: C.text, fontSize: 17, fontWeight: "700" },
  body: { color: C.textDim, fontSize: 14, lineHeight: 20, marginTop: S.xs },
  empty: { paddingVertical: S.xl, gap: S.sm },
  item: { gap: S.sm },
  separator: { height: 1, backgroundColor: C.borderStrong, marginVertical: S.lg },
  rank: { color: C.textFaint, fontSize: 11, letterSpacing: 2, fontWeight: "700" },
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
  noPhone: { color: C.textFaint, fontSize: 12, paddingHorizontal: S.xs },
});
