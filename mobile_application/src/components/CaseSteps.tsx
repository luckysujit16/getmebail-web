import { StyleSheet, Text, View } from "react-native";

import { C } from "@/constants/theme";

export const CASE_STEPS = ["Case submitted", "Payment secured", "Lawyer reviewing"] as const;

/** Glowing dots for finished steps, hollow dots for the rest (as on the website phone mockup). */
export function CaseSteps({ done }: { done: number }) {
  return (
    <View style={{ gap: 8 }}>
      {CASE_STEPS.map((s, i) => {
        const on = i < done;
        return (
          <View key={s} style={styles.row}>
            <View style={[styles.dot, on ? styles.dotOn : styles.dotOff]} />
            <Text style={[styles.text, !on && { color: C.textFaint }]}>{s}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotOn: { backgroundColor: C.text, shadowColor: "#fff", shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: { width: 0, height: 0 }, elevation: 4 },
  dotOff: { borderWidth: 1, borderColor: "rgba(255,255,255,0.4)" },
  text: { color: C.text, fontSize: 14 },
});
