import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { APPROVAL, KV, ls } from "@/components/LawyerParts";
import { signOut, useLawyerHome } from "@/lib/api";
import { useSession } from "@/lib/session";

/** The lawyer's own profile. Name, mobile and Bar Council number are fixed; the rest can be edited. */
export default function LawyerAccount() {
  const saved = useSession((s) => s.lawyer);
  const home = useLawyerHome();
  const lawyer = home.data?.lawyer ?? saved;
  if (!lawyer) return null;
  const approval = APPROVAL[lawyer.status];

  return (
    <ScrollView contentContainerStyle={ls.page}>
      <View style={[ls.card, { borderColor: approval.color }]}>
        <View style={ls.row}>
          <View style={[ls.dot, { backgroundColor: approval.color }]} />
          <Text style={ls.h2}>{approval.title}</Text>
        </View>
        <Text style={ls.body}>{approval.body}</Text>
      </View>

      <View style={ls.card}>
        <Text style={ls.h2}>{lawyer.name}</Text>
        <KV k="Mobile" v={lawyer.phone} />
        <KV k="Bar Council no." v={lawyer.barCouncilNo} />
        <Text style={ls.small}>Your name, mobile number and Bar Council number can only be changed by GetMeBail support.</Text>
      </View>

      <View style={ls.card}>
        <Text style={ls.h2}>Profile</Text>
        <KV k="Title" v={lawyer.title} />
        <KV k="City" v={lawyer.city} />
        <KV k="Email" v={lawyer.email} />
        <KV k="Practice areas" v={lawyer.practiceAreas.join(", ")} />
        <KV k="Experience" v={`${lawyer.experience} years`} />
        <KV k="Languages" v={(lawyer.languages ?? []).join(", ")} />
        <KV k="Education" v={lawyer.education ?? ""} />
        <KV k="Responds" v={lawyer.responseTime ?? ""} />
        <KV k="Cases handled" v={String(lawyer.casesHandled ?? 0)} />
        <KV
          k="Rating"
          v={lawyer.reviews ? `★ ${(lawyer.rating ?? 0).toFixed(1)} from ${lawyer.reviews} review${lawyer.reviews === 1 ? "" : "s"}` : "No reviews yet"}
        />
        {lawyer.bio ? (
          <>
            <Text style={ls.key}>About you</Text>
            <Text style={ls.body}>{lawyer.bio}</Text>
          </>
        ) : null}
      </View>

      <Button title="Edit profile" onPress={() => router.push({ pathname: "/lawyer-edit", params: { section: "profile" } })} />
      <Button title="Sign out" variant="outline" onPress={() => void signOut()} />
    </ScrollView>
  );
}
