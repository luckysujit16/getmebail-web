import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CaseSteps } from "@/components/CaseSteps";
import { C, R, S } from "@/constants/theme";
import { formatMoney } from "@/lib/serviceCharge";
import { QueryState } from "@/components/QueryState";
import { useBookCase, useLawyer } from "@/lib/api";
import { feeForArea, initials } from "@/lib/lawyers";

export default function BookCase() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useLawyer(id);
  const lawyer = query.data;
  const insets = useSafeAreaInsets();
  const book = useBookCase();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [paid, setPaid] = useState(false);
  const [area, setArea] = useState<string | null>(null);
  const paying = book.isPending;

  if (!lawyer) return <QueryState loading={query.isLoading} error={query.error} onRetry={() => query.refetch()} />;
  // The fee depends on the area of law, so pick one when the lawyer has several.
  const caseArea = area ?? (lawyer.practiceAreas.length === 1 ? lawyer.practiceAreas[0] : null);
  const fee = feeForArea(lawyer, caseArea);
  const submitted = title.trim().length > 2 && (caseArea !== null || lawyer.practiceAreas.length === 0);
  const canPay = submitted && !paying && !paid;

  const pay = async () => {
    // TODO: open Razorpay checkout here first (needs a development build, not Expo Go).
    try {
      await book.mutateAsync({ lawyerId: lawyer.id, title: title.trim(), description: description.trim(), practiceArea: caseArea ?? undefined });
    } catch {
      return; // error text is shown under the button
    }
    setPaid(true);
    setTimeout(() => {
      router.dismissAll();
      router.navigate("/cases");
    }, 900);
  };

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingBottom: S.xxl + insets.bottom }]} keyboardShouldPersistTaps="handled">
      <Text style={styles.eyebrow}>YOUR CASE</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="Name your case, e.g. Property dispute"
        placeholderTextColor={C.textFaint}
        style={styles.titleInput}
        editable={!paid}
      />
      <TextInput
        value={description}
        onChangeText={setDescription}
        placeholder="Describe what happened and what help you need"
        placeholderTextColor={C.textFaint}
        multiline
        editable={!paid}
        style={styles.desc}
      />

      {lawyer.practiceAreas.length > 1 && (
        <View style={styles.card}>
          <Text style={styles.eyebrow}>AREA OF LAW</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: S.sm }}>
            {lawyer.practiceAreas.map((a) => {
              const on = caseArea === a;
              return (
                <Pressable
                  key={a}
                  disabled={paid}
                  onPress={() => setArea(a)}
                  style={{ borderWidth: 1, borderColor: on ? C.text : C.cardBorder, backgroundColor: on ? C.text : "transparent", borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 6 }}>
                  <Text style={{ color: on ? "#000" : C.text, fontSize: 13 }}>
                    {a} · {formatMoney(feeForArea(lawyer, a))}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      <View style={styles.card}>
        <View style={styles.lawyerRow}>
          <View style={styles.square}>
            <Text style={styles.squareText}>{initials(lawyer.name)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.lawyerName}>{lawyer.name}</Text>
            <Text style={styles.lawyerSub}>
              {lawyer.title}{lawyer.reviews > 0 ? ` · ★ ${lawyer.rating.toFixed(1)}` : ""}
            </Text>
          </View>
          <View style={styles.match}>
            <Text style={styles.matchText}>MATCH</Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.eyebrow}>ONE-TIME FEE</Text>
        <Text style={styles.fee}>{caseArea || !lawyer.practiceAreas.length ? formatMoney(fee) : "Pick an area"}</Text>
        <View style={styles.track}>
          <View style={[styles.bar, { width: paid ? "100%" : "92%" }]} />
        </View>
        <Text style={styles.note}>Held safely until your lawyer accepts</Text>
      </View>

      <View style={{ marginTop: S.sm }}>
        <CaseSteps done={paid ? 2 : submitted ? 1 : 0} />
      </View>

      <Pressable
        onPress={pay}
        disabled={!canPay}
        style={({ pressed }) => [styles.pay, (!canPay || pressed) && { opacity: canPay ? 0.85 : 0.4 }]}>
        <Text style={styles.payText}>
          {paid ? "Payment secured ✓" : paying ? "Processing…" : `Pay ${formatMoney(fee)}`}
        </Text>
      </Pressable>
      {book.error && <Text style={styles.error}>Couldn't book the case. Check your connection and try again.</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: S.xl, gap: S.md, paddingBottom: S.xxl },
  eyebrow: { color: "rgba(255,255,255,0.5)", fontSize: 11, letterSpacing: 3, fontWeight: "600" },
  titleInput: { color: C.text, fontSize: 26, fontWeight: "800", paddingVertical: 4 },
  desc: {
    color: C.text,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: "top",
    borderColor: C.cardBorder,
    borderWidth: 1,
    borderRadius: R.md,
    padding: S.md,
    backgroundColor: "rgba(255,255,255,0.03)",
  },
  card: {
    borderColor: "rgba(255,255,255,0.15)",
    borderWidth: 1,
    borderRadius: R.md,
    backgroundColor: "rgba(255,255,255,0.05)",
    padding: S.lg,
    gap: 4,
  },
  lawyerRow: { flexDirection: "row", alignItems: "center", gap: S.md },
  square: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  squareText: { color: C.text, fontWeight: "800", fontSize: 14 },
  lawyerName: { color: C.text, fontSize: 16, fontWeight: "700" },
  lawyerSub: { color: "rgba(255,255,255,0.5)", fontSize: 13 },
  match: { backgroundColor: C.accent, borderRadius: R.pill, paddingHorizontal: 8, paddingVertical: 3 },
  matchText: { color: C.onAccent, fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  fee: { color: C.text, fontSize: 32, fontWeight: "800" },
  track: { height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.1)", overflow: "hidden", marginTop: S.sm },
  bar: { height: "100%", borderRadius: 3, backgroundColor: C.text },
  note: { color: "rgba(255,255,255,0.5)", fontSize: 12, marginTop: 6 },
  pay: {
    marginTop: S.lg,
    backgroundColor: C.accent,
    borderRadius: R.md,
    paddingVertical: 16,
    alignItems: "center",
    shadowColor: "#fff",
    shadowOpacity: 0.4,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 0 },
  },
  error: { color: "#f87171", fontSize: 13, textAlign: "center" },
  payText: { color: C.onAccent, fontSize: 16, fontWeight: "700" },
});
