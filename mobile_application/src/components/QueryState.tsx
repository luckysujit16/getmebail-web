import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { C, S } from "@/constants/theme";
import { API_URL } from "@/lib/api";

import { Button } from "./Button";

/** Loading spinner or a friendly error with Retry, for screens that read from the API. */
export function QueryState({ loading, error, onRetry }: { loading: boolean; error: unknown; onRetry: () => void }) {
  if (loading) {
    return (
      <View style={styles.box}>
        <ActivityIndicator color={C.text} />
      </View>
    );
  }
  if (!error) return null;
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Can't reach the server</Text>
      <Text style={styles.body}>Make sure the GetMeBail website (npm run dev) is running at {API_URL} and your phone is on the same Wi-Fi.</Text>
      <Button title="Retry" variant="outline" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { padding: S.xl, gap: S.md, alignItems: "stretch", justifyContent: "center" },
  title: { color: C.text, fontSize: 17, fontWeight: "700", textAlign: "center" },
  body: { color: C.textDim, fontSize: 13, textAlign: "center", lineHeight: 19 },
});
