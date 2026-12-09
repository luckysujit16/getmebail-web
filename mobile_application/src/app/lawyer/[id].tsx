import { router, Stack, useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/Button";
import { TierBadge } from "@/components/TierBadge";
import { C, R, S } from "@/constants/theme";
import { formatMoney } from "@/lib/serviceCharge";
import { QueryState } from "@/components/QueryState";
import { useLawyer } from "@/lib/api";
import { feeForArea, feeRange } from "@/lib/lawyers";

export default function LawyerProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useLawyer(id);
  const lawyer = query.data;
  const insets = useSafeAreaInsets();

  if (query.isLoading || query.error) {
    return <QueryState loading={query.isLoading} error={query.error} onRetry={() => query.refetch()} />;
  }

  if (!lawyer) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <Text style={{ color: C.textDim }}>Lawyer not found.</Text>
      </View>
    );
  }

  const facts: [string, string][] = [
    ["Experience", `${lawyer.experience} years`],
    ["Cases handled", String(lawyer.casesHandled)],
    ["Rating", lawyer.reviews > 0 ? `★ ${lawyer.rating.toFixed(1)} (${lawyer.reviews} review${lawyer.reviews === 1 ? "" : "s"})` : "No reviews yet"],
    ["Responds", lawyer.responseTime],
    ["Languages", lawyer.languages.join(", ")],
    ["Education", lawyer.education],
  ];

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: lawyer.name }} />
      <ScrollView contentContainerStyle={[styles.page, { paddingBottom: 120 + insets.bottom }]}>
        <View style={styles.header}>
          <Avatar name={lawyer.name} size={72} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.name}>{lawyer.name}</Text>
            <Text style={styles.sub}>
              {lawyer.title} · {lawyer.city}
            </Text>
            <TierBadge serviceCharge={lawyer.serviceCharge} />
          </View>
        </View>

        <Text style={styles.body}>{lawyer.bio}</Text>

        <View style={styles.card}>
          <Text style={styles.factKey}>CASE FEE BY AREA OF LAW</Text>
          {lawyer.practiceAreas.map((a) => (
            <View key={a} style={styles.fact}>
              <Text style={styles.factVal}>{a}</Text>
              <Text style={styles.factVal}>{formatMoney(feeForArea(lawyer, a))}</Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          {facts.map(([k, v]) => (
            <View key={k} style={styles.fact}>
              <Text style={styles.factKey}>{k}</Text>
              <Text style={styles.factVal}>{v}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: S.lg + insets.bottom }]}>
        <View>
          <Text style={styles.footLabel}>One-time case fee</Text>
          <Text style={styles.footFee}>
            {feeRange(lawyer).min === feeRange(lawyer).max ? "" : "from "}
            {formatMoney(feeRange(lawyer).min)}
          </Text>
        </View>
        <Button
          title="Book this lawyer"
          style={{ flex: 1 }}
          onPress={() => router.push({ pathname: "/book/[id]", params: { id: lawyer.id } })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: S.lg, gap: S.lg, paddingBottom: 120 },
  header: { flexDirection: "row", gap: S.lg, alignItems: "center" },
  name: { color: C.text, fontSize: 22, fontWeight: "800" },
  sub: { color: C.textDim, fontSize: 14 },
  body: { color: C.textDim, fontSize: 15, lineHeight: 22 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: S.sm },
  chip: { borderColor: C.borderStrong, borderWidth: 1, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { color: C.text, fontSize: 13 },
  card: { backgroundColor: C.card, borderColor: C.cardBorder, borderWidth: 1, borderRadius: R.lg, padding: S.lg, gap: S.md },
  fact: { flexDirection: "row", justifyContent: "space-between", gap: S.lg },
  factKey: { color: C.textFaint, fontSize: 13 },
  factVal: { color: C.text, fontSize: 13, flexShrink: 1, textAlign: "right" },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: S.lg,
    padding: S.lg,
    paddingBottom: S.xl,
    backgroundColor: C.bg,
    borderTopColor: C.cardBorder,
    borderTopWidth: 1,
  },
  footLabel: { color: C.textFaint, fontSize: 12 },
  footFee: { color: C.text, fontSize: 20, fontWeight: "800" },
});
