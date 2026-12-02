import { StyleSheet, Text, View } from "react-native";

import { C, R } from "@/constants/theme";
import { tierFor } from "@/lib/serviceCharge";

export function TierBadge({ serviceCharge }: { serviceCharge: number }) {
  const tier = tierFor(serviceCharge);
  const filled = tier.name === "Premier" || tier.name === "Featured";
  const mark = tier.name === "Premier" ? "◆ " : tier.name === "Featured" ? "◇ " : "";
  return (
    <View style={[styles.badge, filled && styles.filled]}>
      <Text style={[styles.text, filled && styles.filledText]}>
        {mark}
        {tier.name.toUpperCase()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: C.borderStrong,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderRadius: R.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  filled: { backgroundColor: C.accent, borderColor: C.accent },
  text: { color: C.textDim, fontSize: 10, fontWeight: "700", letterSpacing: 1 },
  filledText: { color: C.onAccent },
});
