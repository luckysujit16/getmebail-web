import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Logo } from "@/components/Logo";
import { C, R, S } from "@/constants/theme";

const POINTS = [
  { n: "01", title: "Verified lawyers", body: "Every lawyer is checked before they can take cases." },
  { n: "02", title: "One fixed fee", body: "Pay once for the whole case. No hourly bills, no surprises." },
  { n: "03", title: "Payment held safely", body: "GetMeBail holds your payment until your lawyer accepts." },
];

/** The app's first screen for anyone not signed in. */
export function Welcome({ onStart }: { onStart: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + S.xl, paddingBottom: insets.bottom + S.xl }]}>
      <Logo size={34} />

      <View style={styles.hero}>
        <View style={styles.markWrap}>
          <Logo size={96} wordmark={false} />
        </View>
        <Text style={styles.eyebrow}>LEGAL HELP, ONE FIXED FEE</Text>
        <Text style={styles.h1}>Get the right lawyer for your case, fast.</Text>
        <Text style={styles.body}>Find verified lawyers near you, book your case and track it, all from your phone.</Text>
      </View>

      <View style={{ gap: S.md }}>
        {POINTS.map((p) => (
          <View key={p.n} style={styles.point}>
            <Text style={styles.num}>{p.n}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.pointTitle}>{p.title}</Text>
              <Text style={styles.pointBody}>{p.body}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={{ gap: S.md, marginTop: S.xl }}>
        <Button title="Get started" onPress={onStart} />
        <Text style={styles.note}>Already registered? Tap Get started and sign in with your mobile number.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: S.xl, gap: S.xl },
  hero: { alignItems: "center", gap: S.md, marginTop: S.lg },
  markWrap: {
    width: 150,
    height: 150,
    borderRadius: 75,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: C.cardBorder,
    shadowColor: "#fff",
    shadowOpacity: 0.25,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 0 },
    marginBottom: S.md,
  },
  eyebrow: { color: C.textDim, fontSize: 11, letterSpacing: 3, fontWeight: "600", textAlign: "center" },
  h1: { color: C.text, fontSize: 30, fontWeight: "800", lineHeight: 36, textAlign: "center" },
  body: { color: C.textDim, fontSize: 15, lineHeight: 22, textAlign: "center" },
  point: {
    flexDirection: "row",
    gap: S.lg,
    backgroundColor: C.card,
    borderColor: C.cardBorder,
    borderWidth: 1,
    borderRadius: R.lg,
    padding: S.lg,
  },
  num: { color: C.textFaint, fontSize: 20, fontWeight: "300" },
  pointTitle: { color: C.text, fontSize: 15, fontWeight: "700" },
  pointBody: { color: C.textDim, fontSize: 13, marginTop: 2, lineHeight: 18 },
  note: { color: C.textFaint, fontSize: 12, textAlign: "center", lineHeight: 18 },
});
