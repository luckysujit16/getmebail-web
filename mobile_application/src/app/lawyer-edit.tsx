import { router, Stack, useLocalSearchParams } from "expo-router";
import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";

import { Button } from "@/components/Button";
import { C, R, S } from "@/constants/theme";
import { errorMessage, useUpdateLawyer, type LawyerUpdate } from "@/lib/api";
import { feeForArea, PRACTICE_AREAS } from "@/lib/lawyers";
import { formatMoney, MAX_SERVICE_CHARGE, MIN_SERVICE_CHARGE, tierFor } from "@/lib/serviceCharge";
import { useSession, type LawyerAccount } from "@/lib/session";

const CHARGES = [5, 8, 10, 12, 15, 18, 20, 25, 30];

/** Lawyer edits their profile (section=profile) or their fees and practice areas (section=fees). */
export default function LawyerEdit() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  const lawyer = useSession((s) => s.lawyer);
  if (!lawyer) return null;
  return section === "fees" ? <EditFees lawyer={lawyer} /> : <EditProfile lawyer={lawyer} />;
}

function useSave() {
  const update = useUpdateLawyer();
  const [error, setError] = useState<string | null>(null);
  const save = async (input: LawyerUpdate) => {
    setError(null);
    try {
      await update.mutateAsync(input);
      router.back();
    } catch (e) {
      setError(errorMessage(e));
    }
  };
  return { save, error, busy: update.isPending };
}

function EditProfile({ lawyer }: { lawyer: LawyerAccount }) {
  const [title, setTitle] = useState(lawyer.title);
  const [city, setCity] = useState(lawyer.city);
  const [email, setEmail] = useState(lawyer.email);
  const [experience, setExperience] = useState(String(lawyer.experience));
  const [languages, setLanguages] = useState((lawyer.languages ?? []).join(", "));
  const [education, setEducation] = useState(lawyer.education ?? "");
  const [responseTime, setResponseTime] = useState(lawyer.responseTime ?? "");
  const [bio, setBio] = useState(lawyer.bio ?? "");
  const { save, error, busy } = useSave();
  const ready = title.trim() && city.trim() && experience !== "";

  return (
    <Page title="Edit profile">
      <Field label="TITLE">
        <Input value={title} onChangeText={setTitle} placeholder="e.g. Criminal Defence Advocate" />
      </Field>
      <Field label="CITY">
        <Input value={city} onChangeText={setCity} placeholder="e.g. Pune" />
        <Text style={st.help}>Our team assigns you clients from this city.</Text>
      </Field>
      <Field label="EMAIL (OPTIONAL)">
        <Input value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" />
      </Field>
      <Field label="EXPERIENCE (YEARS)">
        <Input value={experience} onChangeText={(t) => setExperience(t.replace(/\D/g, "").slice(0, 2))} keyboardType="number-pad" />
      </Field>
      <Field label="LANGUAGES">
        <Input value={languages} onChangeText={setLanguages} placeholder="e.g. English, Hindi, Marathi" />
      </Field>
      <Field label="EDUCATION">
        <Input value={education} onChangeText={setEducation} placeholder="e.g. LL.B., ILS Law College, Pune" />
      </Field>
      <Field label="USUALLY RESPONDS">
        <Input value={responseTime} onChangeText={setResponseTime} placeholder="e.g. within 2 hours" />
      </Field>
      <Field label="ABOUT YOU">
        <Input value={bio} onChangeText={setBio} multiline placeholder="Courts you appear in, kinds of cases you take…" style={{ minHeight: 100, textAlignVertical: "top" }} />
      </Field>
      {error && <Text style={st.error}>{error}</Text>}
      <Button
        title={busy ? "Saving…" : "Save profile"}
        disabled={!ready || busy}
        style={{ marginTop: S.lg }}
        onPress={() =>
          void save({
            title: title.trim(),
            city: city.trim(),
            email: email.trim(),
            experience: Number(experience),
            languages,
            education: education.trim(),
            responseTime: responseTime.trim(),
            bio: bio.trim(),
          })
        }
      />
    </Page>
  );
}

function EditFees({ lawyer }: { lawyer: LawyerAccount }) {
  const [areas, setAreas] = useState<string[]>(lawyer.practiceAreas);
  const [fees, setFees] = useState<Record<string, string>>(
    Object.fromEntries(PRACTICE_AREAS.map((a) => [a, lawyer.practiceAreas.includes(a) ? String(feeForArea(lawyer, a)) : ""])),
  );
  const [serviceCharge, setServiceCharge] = useState(lawyer.serviceCharge);
  const { save, error, busy } = useSave();
  const charges = CHARGES.includes(lawyer.serviceCharge) ? CHARGES : [...CHARGES, lawyer.serviceCharge].sort((a, b) => a - b);

  const toggle = (a: string) => setAreas((cur) => (cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a]));
  const areaFees = Object.fromEntries(areas.map((a) => [a, Number(fees[a]) || 0]));
  const ok = areas.length > 0 && Object.values(areaFees).every((f) => f >= 500);
  const tier = tierFor(serviceCharge);

  return (
    <Page title="Edit fees">
      <Field label="PRACTICE AREAS">
        <View style={st.chips}>
          {PRACTICE_AREAS.map((a) => (
            <Chip key={a} label={a} on={areas.includes(a)} onPress={() => toggle(a)} />
          ))}
        </View>
      </Field>

      <Field label="CASE FEE FOR EACH AREA (₹)">
        <Text style={st.help}>One-time fee the client pays for a case in that area. At least ₹500.</Text>
        {areas.map((a) => {
          const fee = Number(fees[a]) || 0;
          return (
            <View key={a} style={{ gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: S.md }}>
                <Text style={[st.help, { flex: 1, color: C.text }]}>{a}</Text>
                <View style={{ width: 140 }}>
                  <Input
                    value={fees[a] ?? ""}
                    onChangeText={(t) => setFees((cur) => ({ ...cur, [a]: t.replace(/\D/g, "").slice(0, 8) }))}
                    placeholder="e.g. 15000"
                    keyboardType="number-pad"
                  />
                </View>
              </View>
              {fee >= 500 && (
                <Text style={[st.help, { textAlign: "right", fontSize: 12 }]}>
                  You receive {formatMoney(Math.round(fee * (1 - serviceCharge / 100)))}
                </Text>
              )}
            </View>
          );
        })}
      </Field>

      <Field label="AGGREGATOR SERVICE CHARGE">
        <Text style={st.help}>
          GetMeBail keeps this share of each case fee ({MIN_SERVICE_CHARGE}% to {MAX_SERVICE_CHARGE}%). A higher service charge puts you
          higher on our team&apos;s list when we assign clients.
        </Text>
        <View style={st.chips}>
          {charges.map((c) => (
            <Chip key={c} label={`${c}%`} on={serviceCharge === c} onPress={() => setServiceCharge(c)} />
          ))}
        </View>
        <Text style={st.help}>
          {tier.name} ranking · {tier.description}
        </Text>
      </Field>

      <Text style={[st.help, { marginTop: S.md }]}>New fees apply to clients assigned to you from now on. Clients already assigned keep the fee agreed then.</Text>
      {error && <Text style={st.error}>{error}</Text>}
      <Button
        title={busy ? "Saving…" : "Save fees"}
        disabled={!ok || busy}
        style={{ marginTop: S.lg }}
        onPress={() => void save({ practiceAreas: areas, areaFees, serviceCharge })}
      />
    </Page>
  );
}

function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <Stack.Screen options={{ title }} />
      <ScrollView contentContainerStyle={st.page} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: S.sm, marginTop: S.md }}>
      <Text style={st.label}>{label}</Text>
      {children}
    </View>
  );
}

function Input({ style, ...props }: TextInputProps) {
  return <TextInput placeholderTextColor={C.textFaint} style={[st.input, style]} {...props} />;
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[st.chip, on && st.chipOn]}>
      <Text style={[st.chipText, on && { color: C.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  page: { padding: S.xl, gap: S.xs, paddingBottom: S.xxl * 2 },
  help: { color: C.textDim, fontSize: 13, lineHeight: 19 },
  label: { color: C.textFaint, fontSize: 11, letterSpacing: 2 },
  input: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderColor: C.borderStrong,
    borderWidth: 1,
    borderRadius: R.md,
    color: C.text,
    padding: S.md,
    fontSize: 15,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: S.sm },
  chip: { borderColor: C.borderStrong, borderWidth: 1, borderRadius: R.pill, paddingVertical: 7, paddingHorizontal: 12 },
  chipOn: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { color: C.text, fontSize: 13, fontWeight: "600" },
  error: { color: "#f87171", fontSize: 13, marginTop: S.md },
});
