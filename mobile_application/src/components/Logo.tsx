import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";

import { C } from "@/constants/theme";

/** GetMeBail mark (scale of justice in a hexagon) plus the GETMEBAIL wordmark, same as the website header. */
export function Logo({ size = 30, wordmark = true }: { size?: number; wordmark?: boolean }) {
  return (
    <View style={styles.row}>
      <Image source={require("@/assets/images/logo.svg")} style={{ width: size, height: size }} contentFit="contain" />
      {wordmark && (
        <Text style={styles.word}>
          GETME<Text style={styles.dim}>BAIL</Text>
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  word: { color: C.text, fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  dim: { color: "rgba(255,255,255,0.5)" },
});
