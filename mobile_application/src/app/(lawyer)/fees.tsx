import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { KV, ls } from "@/components/LawyerParts";
import { useLawyerHome } from "@/lib/api";
import { feeForArea } from "@/lib/lawyers";
import { formatMoney, tierFor } from "@/lib/serviceCharge";
import { useSession } from "@/lib/session";

/** The lawyer's case fee per area of law, what they receive, and their aggregator service charge. */
export default function LawyerFees() {
  const saved = useSession((s) => s.lawyer);
  const home = useLawyerHome();
  const lawyer = home.data?.lawyer ?? saved;
  if (!lawyer) return null;
  const tier = tierFor(lawyer.serviceCharge);
  const receive = (fee: number) => Math.round(fee * (1 - lawyer.serviceCharge / 100));

  return (
    <ScrollView contentContainerStyle={ls.page}>
      <View style={ls.card}>
        <Text style={ls.h2}>Case fee by area of law</Text>
        <Text style={ls.small}>Client pays → you receive</Text>
        {lawyer.practiceAreas.map((a) => {
          const fee = feeForArea(lawyer, a);
          return <KV key={a} k={a} v={`${formatMoney(fee)} → ${formatMoney(receive(fee))}`} />;
        })}
      </View>

      <View style={ls.card}>
        <Text style={ls.h2}>Aggregator service charge</Text>
        <KV k="Your share to GetMeBail" v={`${lawyer.serviceCharge}%`} bold />
        <KV k="Ranking" v={tier.name} />
        <Text style={ls.small}>{tier.description}. A higher service charge puts you higher on our team's list when we assign clients.</Text>
      </View>

      <Button title="Edit fees" onPress={() => router.push({ pathname: "/lawyer-edit", params: { section: "fees" } })} />
    </ScrollView>
  );
}
