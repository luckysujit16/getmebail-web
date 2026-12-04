import { useState, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { Button } from "@/components/Button";
import { C, R, S } from "@/constants/theme";
import { CALL_TIMES, COURTS, errorMessage, useConsultationFee, useCreateEnquiry, usePayEnquiry, type CallTime, type Enquiry } from "@/lib/api";
import { formatMoney } from "@/lib/serviceCharge";
import { PRACTICE_AREAS } from "@/lib/lawyers";
import { useSession } from "@/lib/session";

const AREAS = [...PRACTICE_AREAS, "Other"];
const CITIES = ["Pune", "Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Chennai", "Kolkata", "Ahmedabad", "Nagpur", "Jaipur"];

type Props = { onDone: (e: Enquiry) => void; onCancel?: () => void; previousCount?: number };

/**
 * Four questions (area of law, city, court, best time to call), then the consultation fee set by the admin.
 * After paying, our team calls the client to consult them.
 */
export function CaseRequestForm({ onDone, onCancel, previousCount = 0 }: Props) {
  const client = useSession((s) => s.client);
  const create = useCreateEnquiry();
  const pay = usePayEnquiry();
  const feeQuery = useConsultationFee();
  const fee = feeQuery.data ?? 0;
  const [saved, setSaved] = useState<Enquiry | null>(null);
  const [step, setStep] = useState(0);
  const [area, setArea] = useState("");
  const [otherArea, setOtherArea] = useState("");
  const [city, setCity] = useState(client?.city ?? "");
  const [court, setCourt] = useState("");
  const [courtName, setCourtName] = useState("");
  const [details, setDetails] = useState("");
  const [callTime, setCallTime] = useState<CallTime | null>(null);
  const [error, setError] = useState<string | null>(null);

  const LAST = 4; // 0-3 questions, 4 = review and pay
  const canNext = [area && (area !== "Other" || otherArea.trim()), city.trim().length >= 2, !!court, !!callTime, feeQuery.isSuccess][step];

  // Saves the request (once), then takes the consultation fee. If payment fails, the request stays saved as unpaid.
  const submit = async () => {
    if (!callTime) return;
    setError(null);
    try {
      const e =
        saved ??
        (await create.mutateAsync({
          practiceArea: area,
          otherArea: area === "Other" ? otherArea.trim() : undefined,
          city: city.trim(),
          court,
          courtName: courtName.trim(),
          details: details.trim(),
          callTime,
        }));
      setSaved(e);
      onDone(e.paymentStatus === "paid" ? e : await pay.mutateAsync(e.id));
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const next = () => (step < LAST ? setStep(step + 1) : void submit());
  const back = () => (saved ? undefined : step > 0 ? setStep(step - 1) : onCancel?.());

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <View style={styles.progress}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={[styles.bar, i <= step && { backgroundColor: C.text }]} />
          ))}
        </View>
        <View style={styles.topRow}>
          <Text style={styles.eyebrow}>STEP {step + 1} OF 5</Text>
          {previousCount > 0 && onCancel && (
            <Pressable onPress={onCancel} hitSlop={8}>
              <Text style={styles.link}>My requests ({previousCount})</Text>
            </Pressable>
          )}
        </View>

        {step === 0 && (
          <Section title="What is your case about?" sub="Choose the area of law that fits best.">
            <View style={styles.chips}>
              {AREAS.map((a) => (
                <Chip key={a} label={a} on={area === a} onPress={() => setArea(a)} />
              ))}
            </View>
            {area === "Other" && (
              <Input value={otherArea} onChangeText={setOtherArea} placeholder="e.g. Cheque bounce, cyber fraud" autoFocus />
            )}
          </Section>
        )}

        {step === 1 && (
          <Section title="Which city is your case in?" sub="The city where the case is filed or will be filed.">
            <Input value={city} onChangeText={setCity} placeholder="Type your city" autoFocus />
            <View style={styles.chips}>
              {CITIES.map((c) => (
                <Chip key={c} label={c} on={city.trim().toLowerCase() === c.toLowerCase()} onPress={() => setCity(c)} />
              ))}
            </View>
          </Section>
        )}

        {step === 2 && (
          <Section title="Which court is your case in?" sub="Not sure or not in court yet? That's fine, choose that option.">
            <View style={styles.chips}>
              {COURTS.map((c) => (
                <Chip key={c} label={c} on={court === c} onPress={() => setCourt(c)} />
              ))}
            </View>
            <Text style={styles.label}>COURT NAME (OPTIONAL)</Text>
            <Input value={courtName} onChangeText={setCourtName} placeholder={`e.g. ${city || "Pune"} District Court`} />
            <Text style={styles.label}>ANYTHING ELSE? (OPTIONAL)</Text>
            <Input
              value={details}
              onChangeText={setDetails}
              placeholder="A few words about your case, next hearing date…"
              multiline
              style={{ minHeight: 90, textAlignVertical: "top" }}
            />
          </Section>
        )}

        {step === 3 && (
          <Section title="When should we call you?" sub="Our team will call you in this time slot to understand your case.">
            {(Object.keys(CALL_TIMES) as CallTime[]).map((k) => (
              <Pressable key={k} onPress={() => setCallTime(k)} style={[styles.slot, callTime === k && styles.chipOn]}>
                <Text style={[styles.slotTitle, callTime === k && { color: C.onAccent }]}>{CALL_TIMES[k].label}</Text>
                <Text style={[styles.slotHours, callTime === k && { color: C.onAccent }]}>{CALL_TIMES[k].hours}</Text>
              </Pressable>
            ))}
          </Section>
        )}

        {step === 4 && (
          <Section
            title={fee > 0 ? "Consultation fee" : "Check and send"}
            sub={
              fee > 0
                ? "Pay once to book a call with our legal team. They'll understand your case and suggest the right lawyer."
                : "Our legal team will call you to understand your case and suggest the right lawyer."
            }>
            <View style={styles.summary}>
              {[
                ["Area of law", area === "Other" ? otherArea.trim() : area],
                ["City", city.trim()],
                ["Court", courtName.trim() ? `${court}, ${courtName.trim()}` : court],
                ["Call me", callTime ? `${CALL_TIMES[callTime].label}, ${CALL_TIMES[callTime].hours}` : ""],
              ].map(([k, v]) => (
                <View key={k} style={styles.kv}>
                  <Text style={styles.key}>{k}</Text>
                  <Text style={styles.val}>{v}</Text>
                </View>
              ))}
              <View style={[styles.kv, styles.total]}>
                <Text style={styles.totalKey}>Consultation fee</Text>
                <Text style={styles.totalVal}>{feeQuery.isLoading ? "…" : fee > 0 ? formatMoney(fee) : "Free"}</Text>
              </View>
            </View>
            {fee > 0 && <Text style={styles.small}>Test mode: no money is charged yet. Online payment will be added before launch.</Text>}
          </Section>
        )}

        {error && <Text style={styles.error}>{error}</Text>}

        <View style={styles.actions}>
          {(step > 0 || onCancel) && !saved && <Button title="Back" variant="outline" onPress={back} style={{ flex: 1 }} />}
          <Button
            title={
              step < LAST
                ? "Next"
                : create.isPending || pay.isPending
                  ? "Please wait…"
                  : fee > 0
                    ? `Pay ${formatMoney(fee)}`
                    : "Request a call"
            }
            disabled={!canNext || create.isPending || pay.isPending}
            onPress={next}
            style={{ flex: 2 }}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Section({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <View style={{ gap: S.md }}>
      <Text style={styles.h1}>{title}</Text>
      <Text style={styles.body}>{sub}</Text>
      {children}
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && { color: C.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

function Input(props: React.ComponentProps<typeof TextInput>) {
  return <TextInput placeholderTextColor={C.textFaint} {...props} style={[styles.input, props.style]} />;
}

const styles = StyleSheet.create({
  page: { padding: S.lg, gap: S.lg, paddingBottom: S.xxl * 2 },
  progress: { flexDirection: "row", gap: S.sm },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.15)" },
  eyebrow: { color: C.textDim, fontSize: 11, letterSpacing: 3, fontWeight: "600" },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  link: { color: C.text, fontSize: 13, fontWeight: "600", textDecorationLine: "underline" },
  slot: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderColor: C.borderStrong,
    borderWidth: 1,
    borderRadius: R.md,
    paddingVertical: 16,
    paddingHorizontal: S.lg,
  },
  slotTitle: { color: C.text, fontSize: 16, fontWeight: "700" },
  slotHours: { color: C.textDim, fontSize: 14 },
  summary: { backgroundColor: C.card, borderColor: C.cardBorder, borderWidth: 1, borderRadius: R.lg, padding: S.lg, gap: S.sm },
  kv: { flexDirection: "row", justifyContent: "space-between", gap: S.lg },
  key: { color: C.textFaint, fontSize: 13 },
  val: { color: C.text, fontSize: 13, flexShrink: 1, textAlign: "right" },
  total: { borderTopColor: C.cardBorder, borderTopWidth: 1, paddingTop: S.sm, marginTop: S.xs },
  totalKey: { color: C.text, fontSize: 15, fontWeight: "700" },
  totalVal: { color: C.text, fontSize: 18, fontWeight: "800" },
  small: { color: C.textFaint, fontSize: 12, lineHeight: 18 },
  h1: { color: C.text, fontSize: 26, fontWeight: "800", lineHeight: 32 },
  body: { color: C.textDim, fontSize: 14, lineHeight: 20 },
  label: { color: C.textFaint, fontSize: 11, letterSpacing: 2, marginTop: S.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: S.sm },
  chip: { borderColor: C.borderStrong, borderWidth: 1, borderRadius: R.pill, paddingVertical: 8, paddingHorizontal: 14 },
  chipOn: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { color: C.text, fontSize: 13, fontWeight: "600" },
  input: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderColor: C.borderStrong,
    borderWidth: 1,
    borderRadius: R.md,
    color: C.text,
    padding: S.md,
    fontSize: 15,
  },
  error: { color: "#f87171", fontSize: 13 },
  actions: { flexDirection: "row", gap: S.md, marginTop: S.md },
});
