import { Link } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { C, R, S } from "@/constants/theme";
import { formatMoney } from "@/lib/serviceCharge";
import { feeForArea, feeRange, type Lawyer } from "@/lib/lawyers";

import { Avatar } from "./Avatar";
import { TierBadge } from "./TierBadge";

/** With `area`, shows the lawyer's fee for that area of law; otherwise their fee range ("from ₹X"). */
export function LawyerCard({ lawyer, area }: { lawyer: Lawyer; area?: string }) {
  const fees = area && lawyer.practiceAreas.includes(area) ? { min: feeForArea(lawyer, area), max: feeForArea(lawyer, area) } : feeRange(lawyer);
  return (
    <Link href={{ pathname: "/lawyer/[id]", params: { id: lawyer.id } }} asChild>
      <Pressable style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
        <View style={styles.row}>
          <Avatar name={lawyer.name} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.name}>{lawyer.name}</Text>
            <Text style={styles.sub}>
              {lawyer.title} · {lawyer.city}
            </Text>
          </View>
          <TierBadge serviceCharge={lawyer.serviceCharge} />
        </View>
        <Text style={styles.areas}>{lawyer.practiceAreas.join(" · ")}</Text>
        <View style={styles.stats}>
          <Text style={styles.stat}>{lawyer.reviews > 0 ? `★ ${lawyer.rating.toFixed(1)} (${lawyer.reviews})` : "New · no reviews yet"}</Text>
          <Text style={styles.stat}>{lawyer.experience} yrs</Text>
          <Text style={styles.fee}>{fees.min === fees.max ? formatMoney(fees.min) : `from ${formatMoney(fees.min)}`}</Text>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.card,
    borderColor: C.cardBorder,
    borderWidth: 1,
    borderRadius: R.lg,
    padding: S.lg,
    gap: S.md,
  },
  row: { flexDirection: "row", alignItems: "center", gap: S.md },
  name: { color: C.text, fontSize: 16, fontWeight: "700" },
  sub: { color: C.textDim, fontSize: 13 },
  areas: { color: C.textDim, fontSize: 13 },
  stats: { flexDirection: "row", alignItems: "center", gap: S.lg },
  stat: { color: C.textDim, fontSize: 13 },
  fee: { color: C.text, fontSize: 15, fontWeight: "700", marginLeft: "auto" },
});
