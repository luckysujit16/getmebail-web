import { ScrollView, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { C, R, S } from "@/constants/theme";
import { signOut } from "@/lib/api";
import { MIN_SERVICE_CHARGE, TIERS } from "@/lib/serviceCharge";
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

      <View style={styles.card}>
        <Text style={styles.h2}>Are you a lawyer?</Text>
        <Text style={styles.body}>
          Join GetMeBail and get paid for every case. The platform keeps an aggregator service charge of at least{" "}
          {MIN_SERVICE_CHARGE}%. Choose a higher aggregator service charge and you rank higher, so you get more cases.
        </Text>
        {TIERS.map((t) => (
          <View key={t.name} style={styles.tier}>
            <Text style={styles.tierName}>
              {t.name} · {t.min}%+
            </Text>
            <Text style={styles.tierBody}>{t.description}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.card, borderColor: C.cardBorder, borderWidth: 1, borderRadius: R.lg, padding: S.lg, gap: S.md },
  h2: { color: C.text, fontSize: 18, fontWeight: "700" },
  body: { color: C.textDim, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: S.lg },
  key: { color: C.textFaint, fontSize: 13 },
  val: { color: C.text, fontSize: 13, flexShrink: 1, textAlign: "right" },
  tier: { borderTopColor: C.cardBorder, borderTopWidth: 1, paddingTop: S.sm },
  tierName: { color: C.text, fontSize: 14, fontWeight: "700" },
  tierBody: { color: C.textDim, fontSize: 13 },
});
