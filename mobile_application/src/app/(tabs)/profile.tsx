import { ScrollView, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { C, R, S } from "@/constants/theme";
import { signOut } from "@/lib/api";
import { useSession } from "@/lib/session";

export default function Profile() {
  const client = useSession((s) => s.client);
  return (
    <ScrollView contentContainerStyle={{ padding: S.lg, gap: S.lg }}>
      <View style={styles.card}>
        <Text style={styles.h2}>{client?.name ?? "Your account"}</Text>
        {[
          ["Mobile", client?.phone],
          ["Email", client?.email],
          ["City", client?.city],
        ].map(([k, v]) => (
          <View key={k} style={styles.row}>
            <Text style={styles.key}>{k}</Text>
            <Text style={styles.val}>{v || "—"}</Text>
          </View>
        ))}
        <Button title="Sign out" variant="outline" onPress={() => void signOut()} />
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.card, borderColor: C.cardBorder, borderWidth: 1, borderRadius: R.lg, padding: S.lg, gap: S.md },
  h2: { color: C.text, fontSize: 18, fontWeight: "700" },
  row: { flexDirection: "row", justifyContent: "space-between", gap: S.lg },
  key: { color: C.textFaint, fontSize: 13 },
  val: { color: C.text, fontSize: 13, flexShrink: 1, textAlign: "right" },
});
