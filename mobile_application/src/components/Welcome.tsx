import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { Logo } from "@/components/Logo";
import { LogoLoader } from "@/components/LogoLoader";
import { C, S } from "@/constants/theme";

/** The app's first screen for anyone not signed in. */
export function Welcome({ onStart }: { onStart: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + S.xl, paddingBottom: insets.bottom + S.xl }]}>
      <Logo size={34} />

      <View style={styles.hero}>
        <LogoLoader size={96} />
        <Text style={styles.eyebrow}>LEGAL HELP, ONE FIXED FEE</Text>
        <Text style={styles.h1}>Get the right lawyer for your case, fast.</Text>
        <Text style={styles.body}>Find verified lawyers near you, book your case and track it, all from your phone.</Text>
      </View>

      <View style={{ gap: S.md }}>
        <Button title="Get started" onPress={onStart} />
        <Text style={styles.note}>Already registered? Tap Get started and sign in with Google or your mobile number.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: S.xl, gap: S.xl },
  hero: { flex: 1, alignItems: "center", justifyContent: "center", gap: S.md },
  eyebrow: { color: C.textDim, fontSize: 11, letterSpacing: 3, fontWeight: "600", textAlign: "center", marginTop: S.md },
  h1: { color: C.text, fontSize: 30, fontWeight: "800", lineHeight: 36, textAlign: "center" },
  body: { color: C.textDim, fontSize: 15, lineHeight: 22, textAlign: "center" },
  note: { color: C.textFaint, fontSize: 12, textAlign: "center", lineHeight: 18 },
});
