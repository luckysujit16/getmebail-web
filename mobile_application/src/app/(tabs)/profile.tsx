import { ScrollView, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { C, R, S } from "@/constants/theme";
import { MIN_SERVICE_CHARGE, TIERS } from "@/lib/serviceCharge";

export default function Profile() {
  return (
    <ScrollView contentContainerStyle={{ padding: S.lg, gap: S.lg }}>
      <View style={styles.card}>
        <Text style={styles.h2}>Sign in</Text>
        <Text style={styles.body}>Log in with your mobile number to book lawyers and track your cases.</Text>
        {/* TODO: hook up OTP login once the backend is ready. */}
        <Button title="Continue with mobile number" disabled />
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
  tier: { borderTopColor: C.cardBorder, borderTopWidth: 1, paddingTop: S.sm },
  tierName: { color: C.text, fontSize: 14, fontWeight: "700" },
  tierBody: { color: C.textDim, fontSize: 13 },
});
