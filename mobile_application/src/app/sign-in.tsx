import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { GoogleButton } from "@/components/GoogleButton";
import { Logo } from "@/components/Logo";
import { ProfileForm } from "@/components/ProfileForm";
import { VerifyCode } from "@/components/VerifyCode";
import { Welcome } from "@/components/Welcome";
import { C, R, S } from "@/constants/theme";
import { errorMessage, requestOtp, type AuthResult, type NeedsProfile } from "@/lib/api";
import type { Role } from "@/lib/session";

type Sent = { phone: string; isNewUser: boolean; devOtp?: string };

/**
 * Everything before sign-in, on one screen so the app always starts at Welcome:
 * Welcome -> "client or lawyer?" -> Google or mobile number (+ code) -> details form for new accounts.
 */
export default function SignIn() {
  const insets = useSafeAreaInsets();
  const [started, setStarted] = useState(false);
  const [role, setRole] = useState<Role | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const [signup, setSignup] = useState<NeedsProfile | null>(null);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const digits = phone.replace(/\D/g, "");
  const valid = /^[6-9]\d{9}$/.test(digits);

  // Signed in -> the app switches to the home screen by itself. New account -> details form.
  const onResult = (r: AuthResult) => {
    if ("needsProfile" in r) setSignup(r);
  };

  const restart = () => {
    setSignup(null);
    setSent(null);
    setError(null);
  };

  const getCode = async () => {
    if (!role) return;
    setBusy(true);
    setError(null);
    try {
      setSent(await requestOtp(digits, role));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const pad = { paddingTop: insets.top + S.lg, paddingBottom: insets.bottom };

  if (!started) return <Welcome onStart={() => setStarted(true)} />;

  if (signup) {
    return (
      <View style={[{ flex: 1 }, pad]}>
        <ProfileForm signup={signup} onCancel={restart} />
      </View>
    );
  }

  if (sent && role) {
    return (
      <View style={[{ flex: 1 }, pad]}>
        <VerifyCode {...sent} role={role} onChangeNumber={() => setSent(null)} onResult={onResult} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={[styles.page, { paddingTop: insets.top + S.xxl, paddingBottom: insets.bottom + S.xl }]}
        keyboardShouldPersistTaps="handled">
        <View style={styles.topRow}>
          <Pressable
            onPress={() => {
              setError(null);
              if (role) setRole(null);
              else setStarted(false);
            }}
            hitSlop={10}>
            <Text style={styles.back}>← Back</Text>
          </Pressable>
          <Logo size={30} />
        </View>

        {!role ? (
          <>
            <View style={{ gap: S.sm, marginTop: S.xxl }}>
              <Text style={styles.eyebrow}>GET STARTED</Text>
              <Text style={styles.h1}>Are you a client or a lawyer?</Text>
              <Text style={styles.body}>Choose one to sign up or sign in.</Text>
            </View>
            <RoleCard
              title="I need a lawyer"
              tag="CLIENT"
              body="Find a verified lawyer, pay one fixed fee and track your case."
              onPress={() => setRole("client")}
            />
            <RoleCard
              title="I'm a lawyer"
              tag="LAWYER"
              body="Get cases from clients near you. Set your fee and your aggregator service charge."
              onPress={() => setRole("lawyer")}
            />
          </>
        ) : (
          <>
            <View style={{ gap: S.sm, marginTop: S.xxl }}>
              <Text style={styles.eyebrow}>{role === "client" ? "CLIENT ACCOUNT" : "LAWYER ACCOUNT"}</Text>
              <Text style={styles.h1}>{role === "client" ? "Sign up to find the right lawyer." : "Sign up to get cases."}</Text>
              <Text style={styles.body}>Already registered? Use the same Google account or number and you&apos;ll be signed in.</Text>
            </View>

            <View style={{ marginTop: S.xl }}>
              <GoogleButton role={role} onResult={onResult} onError={setError} />
            </View>

            <View style={styles.or}>
              <View style={styles.line} />
              <Text style={styles.orText}>OR USE YOUR MOBILE NUMBER</Text>
              <View style={styles.line} />
            </View>

            <View style={styles.phoneRow}>
              <Text style={styles.prefix}>+91</Text>
              <TextInput
                value={phone}
                onChangeText={(t) => setPhone(t.replace(/[^\d ]/g, "").slice(0, 11))}
                placeholder="98765 43210"
                placeholderTextColor={C.textFaint}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                maxLength={11}
                style={styles.phoneInput}
                onSubmitEditing={() => valid && !busy && getCode()}
                returnKeyType="next"
              />
            </View>
            {error && <Text style={styles.error}>{error}</Text>}
            <Button title={busy ? "Sending code…" : "Get code"} disabled={!valid || busy} onPress={getCode} style={{ marginTop: S.md }} />
            <Text style={styles.note}>By continuing you agree to GetMeBail&apos;s terms. GetMeBail is a marketplace, not a law firm.</Text>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function RoleCard({ title, tag, body, onPress }: { title: string; tag: string; body: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.8 }]}>
      <View style={{ flex: 1, gap: S.xs }}>
        <Text style={styles.tag}>{tag}</Text>
        <Text style={styles.cardTitle}>{title}</Text>
        <Text style={styles.cardBody}>{body}</Text>
      </View>
      <Text style={styles.arrow}>→</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  back: { color: C.textDim, fontSize: 15 },
  page: { paddingHorizontal: S.xl, gap: S.sm, flexGrow: 1 },
  eyebrow: { color: C.textDim, fontSize: 11, letterSpacing: 3, fontWeight: "600" },
  h1: { color: C.text, fontSize: 30, fontWeight: "800", lineHeight: 36 },
  body: { color: C.textDim, fontSize: 15, lineHeight: 22 },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: S.md,
    backgroundColor: C.card,
    borderColor: C.borderStrong,
    borderWidth: 1,
    borderRadius: R.lg,
    padding: S.lg,
    marginTop: S.lg,
  },
  tag: { color: C.textFaint, fontSize: 10, letterSpacing: 2, fontWeight: "700" },
  cardTitle: { color: C.text, fontSize: 19, fontWeight: "800" },
  cardBody: { color: C.textDim, fontSize: 13, lineHeight: 19 },
  arrow: { color: C.text, fontSize: 22 },
  or: { flexDirection: "row", alignItems: "center", gap: S.md, marginVertical: S.xl },
  line: { flex: 1, height: 1, backgroundColor: C.cardBorder },
  orText: { color: C.textFaint, fontSize: 10, letterSpacing: 2 },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    borderColor: C.borderStrong,
    borderWidth: 1,
    borderRadius: R.md,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  prefix: { color: C.text, fontSize: 18, fontWeight: "600", paddingLeft: S.lg, paddingRight: S.sm },
  phoneInput: { flex: 1, color: C.text, fontSize: 18, paddingVertical: 14, paddingRight: S.lg, letterSpacing: 1 },
  error: { color: "#f87171", fontSize: 13, marginTop: S.sm },
  note: { color: C.textFaint, fontSize: 12, lineHeight: 18, marginTop: S.lg, textAlign: "center" },
});
