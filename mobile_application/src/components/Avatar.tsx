import { StyleSheet, Text, View } from "react-native";

import { C } from "@/constants/theme";
import { initials } from "@/lib/lawyers";

export function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.text, { fontSize: size * 0.36 }]}>{initials(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    backgroundColor: "#1a1a1d",
    borderWidth: 1,
    borderColor: C.borderStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { color: C.text, fontWeight: "700" },
});
