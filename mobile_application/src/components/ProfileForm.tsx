import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";

import { Button } from "@/components/Button";
import { C, R, S } from "@/constants/theme";
import { errorMessage, register, type NeedsProfile } from "@/lib/api";
import { PRACTICE_AREAS } from "@/lib/lawyers";
import { formatMoney, MAX_SERVICE_CHARGE, MIN_SERVICE_CHARGE, tierFor } from "@/lib/serviceCharge";

const CHARGES = [5, 10, 15, 20, 25, 30];

type Props = { signup: NeedsProfile; onCancel: () => void };

/** Last step for a new account: their details. Lawyers also give practice details and choose their aggregator service charge. */
export function ProfileForm({ signup, onCancel }: Props) {
  const lawyer = signup.role === "lawyer";
  const needsPhone = !signup.prefill.phone; // Google sign-ups give their number here.

  const [name, setName] = useState(signup.prefill.name);
  const [email, setEmail] = useState(signup.prefill.email);
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [title, setTitle] = useState("");
  const [barCouncilNo, setBarCouncilNo] = useState("");
  const [areas, setAreas] = useState<string[]>([]);
  const [experience, setExperience] = useState("");
  // Case fee for each practice area the lawyer picks.
  const [fees, setFees] = useState<Record<string, string>>({});
  const [serviceCharge, setServiceCharge] = useState(10);
  const [languages, setLanguages] = useState("");
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const areaFees = Object.fromEntries(areas.map((a) => [a, Number(fees[a]) || 0]));
  const feeValues = Object.values(areaFees);
  const feesOk = areas.length > 0 && feeValues.every((f) => f >= 500);
  const feeNum = feeValues.length ? Math.min(...feeValues) : 0;
  const feeMax = feeValues.length ? Math.max(...feeValues) : 0;
  const payout = Math.round(feeNum * (1 - serviceCharge / 100));
  const phoneOk = !needsPhone || /^[6-9]\d{9}$/.test(phone.replace(/\D/g, ""));
  const ready =
    name.trim().length >= 2 &&
    phoneOk &&
    (!lawyer || (title.trim() && city.trim() && barCouncilNo.trim() && areas.length && experience !== "" && feesOk));

  const toggleArea = (a: string) => setAreas((cur) => (cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a]));

  // After success the session is signed in and the app opens the right home screen by itself.
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const base = { name: name.trim(), email: email.trim(), city: city.trim(), ...(needsPhone ? { phone: phone.replace(/\D/g, "") } : {}) };
      await register(
        signup.signupToken,
        lawyer
          ? {
              ...base,
              title: title.trim(),
              barCouncilNo: barCouncilNo.trim(),
              practiceAreas: areas,
              experience: Number(experience),
              fee: feeNum,
              areaFees,
              serviceCharge,
              languages,
              bio: bio.trim(),
            }
          : base,
      );
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Pressable onPress={onCancel} hitSlop={10} style={{ alignSelf: "flex-start" }}>
          <Text style={styles.back}>← Start again</Text>
        </Pressable>
        <Text style={styles.eyebrow}>{lawyer ? "LAWYER REGISTRATION" : "CREATE YOUR ACCOUNT"}</Text>
        <Text style={styles.h1}>{lawyer ? "Tell clients about your practice" : "A few details about you"}</Text>
        {lawyer && (
          <Text style={styles.body}>
            We check your Bar Council enrolment before your profile is shown to clients. This usually takes a day.
          </Text>
        )}

        <Field label="FULL NAME">
          <Input value={name} onChangeText={setName} placeholder={lawyer ? "Adv. Your Name" : "Your full name"} autoComplete="name" />
        </Field>
        {needsPhone && (
          <Field label="MOBILE NUMBER">
            <Input
              value={phone}
              onChangeText={(t) => setPhone(t.replace(/[^\d ]/g, "").slice(0, 11))}
              placeholder="98765 43210"
              keyboardType="phone-pad"
              autoComplete="tel"
            />
          </Field>
        )}
        <Field label="EMAIL (OPTIONAL)">
          <Input value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        </Field>
        <Field label={lawyer ? "CITY" : "CITY (OPTIONAL)"}>
          <Input value={city} onChangeText={setCity} placeholder="e.g. Pune" />
        </Field>

        {lawyer && (
          <>
            <Field label="TITLE">
              <Input value={title} onChangeText={setTitle} placeholder="e.g. Criminal Defence Advocate" />
            </Field>
            <Field label="BAR COUNCIL ENROLMENT NUMBER">
              <Input value={barCouncilNo} onChangeText={setBarCouncilNo} placeholder="e.g. MAH/1234/2015" autoCapitalize="characters" />
            </Field>
            <Field label="PRACTICE AREAS">
              <View style={styles.chips}>
                {PRACTICE_AREAS.map((a) => (
                  <Chip key={a} label={a} on={areas.includes(a)} onPress={() => toggleArea(a)} />
                ))}
              </View>
            </Field>
            <View style={{ flexDirection: "row", gap: S.md }}>
              <View style={{ flex: 1 }}>
                <Field label="EXPERIENCE (YEARS)">
                  <Input value={experience} onChangeText={(t) => setExperience(t.replace(/\D/g, "").slice(0, 2))} placeholder="e.g. 8" keyboardType="number-pad" />
                </Field>
              </View>
            </View>
            {areas.length > 0 && (
              <Field label="CASE FEE FOR EACH AREA (₹)">
                <Text style={styles.help}>One-time fee the client pays for a case in that area of law. At least ₹500.</Text>
                {areas.map((a) => (
                  <View key={a} style={{ flexDirection: "row", alignItems: "center", gap: S.md }}>
                    <Text style={[styles.help, { flex: 1, color: C.text }]}>{a}</Text>
                    <View style={{ width: 140 }}>
                      <Input
                        value={fees[a] ?? ""}
                        onChangeText={(t) => setFees((cur) => ({ ...cur, [a]: t.replace(/\D/g, "").slice(0, 8) }))}
                        placeholder="e.g. 15000"
                        keyboardType="number-pad"
                      />
                    </View>
                  </View>
                ))}
              </Field>
            )}

            <Field label="AGGREGATOR SERVICE CHARGE">
              <Text style={styles.help}>
                GetMeBail keeps this share of each case fee ({MIN_SERVICE_CHARGE}% to {MAX_SERVICE_CHARGE}%). A higher service charge ranks
                you higher, so more clients see you.
              </Text>
              <View style={styles.chips}>
                {CHARGES.map((c) => (
                  <Chip key={c} label={`${c}%`} on={serviceCharge === c} onPress={() => setServiceCharge(c)} />
                ))}
              </View>
              <View style={styles.summary}>
                <Text style={styles.summaryText}>
                  {tierFor(serviceCharge).name} ranking · {tierFor(serviceCharge).description}
                </Text>
                {feeNum > 0 && (
                  <Text style={styles.summaryText}>
                    {feeMax > feeNum ? `On your lowest fee: client pays ${formatMoney(feeNum)}` : `Client pays ${formatMoney(feeNum)}`} · you
                    receive {formatMoney(payout)}
                  </Text>
                )}
              </View>
            </Field>

            <Field label="LANGUAGES (OPTIONAL)">
              <Input value={languages} onChangeText={setLanguages} placeholder="e.g. English, Hindi, Marathi" />
            </Field>
            <Field label="ABOUT YOU (OPTIONAL)">
              <Input value={bio} onChangeText={setBio} placeholder="Courts you appear in, kinds of cases you take…" multiline style={{ minHeight: 90, textAlignVertical: "top" }} />
            </Field>
          </>
        )}

        {error && <Text style={styles.error}>{error}</Text>}
        <Button
          title={busy ? "Creating your account…" : lawyer ? "Submit for approval" : "Create account"}
          disabled={!ready || busy}
          onPress={submit}
          style={{ marginTop: S.lg }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: S.sm, marginTop: S.md }}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

function Input({ style, ...props }: TextInputProps) {
  return <TextInput placeholderTextColor={C.textFaint} style={[styles.input, style]} {...props} />;
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && { color: C.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { padding: S.xl, gap: S.xs, paddingBottom: S.xxl * 2 },
  back: { color: C.textDim, fontSize: 15, marginBottom: S.md },
  eyebrow: { color: C.textDim, fontSize: 11, letterSpacing: 3, fontWeight: "600" },
  h1: { color: C.text, fontSize: 26, fontWeight: "800", lineHeight: 32, marginTop: S.xs },
  body: { color: C.textDim, fontSize: 14, lineHeight: 20, marginTop: S.xs },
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
  summary: { backgroundColor: C.card, borderColor: C.cardBorder, borderWidth: 1, borderRadius: R.md, padding: S.md, gap: S.xs },
  summaryText: { color: C.textDim, fontSize: 13, lineHeight: 18 },
  error: { color: "#f87171", fontSize: 13, marginTop: S.md },
});
