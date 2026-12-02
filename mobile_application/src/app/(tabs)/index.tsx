import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { LawyerCard } from "@/components/LawyerCard";
import { C, R, S } from "@/constants/theme";
import { QueryState } from "@/components/QueryState";
import { useLawyers } from "@/lib/api";
import { PRACTICE_AREAS } from "@/lib/lawyers";

const STEPS = [
  { n: "01", title: "Find your lawyer", body: "Search by city, practice area, rating and fee." },
  { n: "02", title: "Pay one fixed fee", body: "One-time payment for the whole case. No surprise bills." },
  { n: "03", title: "Track your case", body: "Follow progress and talk to your lawyer in the app." },
];

export default function Home() {
  const [q, setQ] = useState("");
  const lawyers = useLawyers();
  const top = (lawyers.data ?? []).slice(0, 3);

  const search = (params: { q?: string; area?: string }) =>
    router.push({ pathname: "/lawyers", params });

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.eyebrow}>LEGAL HELP, ONE FIXED FEE</Text>
      <Text style={styles.h1}>Get the right lawyer for your case, fast.</Text>

      <TextInput
        value={q}
        onChangeText={setQ}
        onSubmitEditing={() => search({ q })}
        placeholder="Search lawyer, city or problem"
        placeholderTextColor={C.textFaint}
        returnKeyType="search"
        style={styles.input}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
        {PRACTICE_AREAS.map((a) => (
          <Pressable key={a} onPress={() => search({ area: a })} style={styles.chip}>
            <Text style={styles.chipText}>{a}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <Text style={styles.h2}>Top lawyers</Text>
      <QueryState loading={lawyers.isLoading} error={lawyers.error} onRetry={() => lawyers.refetch()} />
      <View style={{ gap: S.md }}>
        {top.map((l) => (
          <LawyerCard key={l.id} lawyer={l} />
        ))}
      </View>

      <Text style={styles.h2}>How it works</Text>
      <View style={{ gap: S.md }}>
        {STEPS.map((s) => (
          <View key={s.n} style={styles.step}>
            <Text style={styles.stepNum}>{s.n}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.stepTitle}>{s.title}</Text>
              <Text style={styles.stepBody}>{s.body}</Text>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: S.lg, gap: S.lg, paddingBottom: S.xxl },
  eyebrow: { color: C.textDim, fontSize: 11, letterSpacing: 3, fontWeight: "600" },
  h1: { color: C.text, fontSize: 30, fontWeight: "800", lineHeight: 36 },
  h2: { color: C.text, fontSize: 20, fontWeight: "700", marginTop: S.sm },
  input: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderColor: C.borderStrong,
    borderWidth: 1,
    borderRadius: R.md,
    color: C.text,
    paddingHorizontal: S.lg,
    paddingVertical: 14,
    fontSize: 15,
  },
  chip: {
    borderColor: C.borderStrong,
    borderWidth: 1,
    borderRadius: R.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipText: { color: C.text, fontSize: 13 },
  step: {
    flexDirection: "row",
    gap: S.lg,
    backgroundColor: C.card,
    borderColor: C.cardBorder,
    borderWidth: 1,
    borderRadius: R.lg,
    padding: S.lg,
  },
  stepNum: { color: C.textFaint, fontSize: 22, fontWeight: "300" },
  stepTitle: { color: C.text, fontSize: 15, fontWeight: "700" },
  stepBody: { color: C.textDim, fontSize: 13, marginTop: 2 },
});
