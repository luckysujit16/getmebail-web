import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { Button } from "@/components/Button";
import { C, R, S } from "@/constants/theme";
import { errorMessage, requestOtp, verifyOtp, type AuthResult } from "@/lib/api";
import type { Role } from "@/lib/session";

const RESEND_SECONDS = 30;

type Props = {
  phone: string;
  role: Role;
  isNewUser: boolean;
  devOtp?: string;
  onChangeNumber: () => void;
  onResult: (r: AuthResult) => void;
};

/** Enter the 6-digit code. Existing accounts are signed in; new ones go on to the details form. */
export function VerifyCode({ phone, role, isNewUser, devOtp: firstDevOtp, onChangeNumber, onResult }: Props) {
  const [devOtp, setDevOtp] = useState(firstDevOtp ?? "");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wait, setWait] = useState(RESEND_SECONDS);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      onResult(await verifyOtp({ phone, code, role }));
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  const resend = async () => {
    setError(null);
    try {
      const r = await requestOtp(phone, role);
      setDevOtp(r.devOtp ?? "");
      setCode("");
      setWait(RESEND_SECONDS);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const shown = phone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>{isNewUser ? "CREATE YOUR ACCOUNT" : "WELCOME BACK"}</Text>
        <Text style={styles.h1}>Enter the code</Text>
        <Text style={styles.body}>We sent a 6-digit code to {shown}.</Text>
        <Pressable onPress={onChangeNumber} hitSlop={8} style={{ alignSelf: "flex-start" }}>
          <Text style={styles.change}>Change number</Text>
        </Pressable>

        {devOtp ? (
          <View style={styles.dev}>
            <Text style={styles.devText}>Test mode (no SMS service connected yet): your code is {devOtp}</Text>
          </View>
        ) : null}

        <TextInput
          value={code}
          onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))}
          placeholder="••••••"
          placeholderTextColor={C.textFaint}
          keyboardType="number-pad"
          autoComplete="sms-otp"
          textContentType="oneTimeCode"
          maxLength={6}
          autoFocus
          style={styles.code}
          onSubmitEditing={() => /^\d{6}$/.test(code) && !busy && submit()}
        />

        {error && <Text style={styles.error}>{error}</Text>}

        <Button
          title={busy ? "Checking…" : isNewUser ? "Verify and continue" : "Sign in"}
          disabled={!/^\d{6}$/.test(code) || busy}
          onPress={submit}
          style={{ marginTop: S.lg }}
        />

        <Pressable onPress={resend} disabled={wait > 0} style={{ alignSelf: "center", padding: S.md }}>
          <Text style={[styles.resend, wait > 0 && { color: C.textFaint }]}>
            {wait > 0 ? `Resend code in ${wait}s` : "Resend code"}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  page: { padding: S.xl, gap: S.sm, paddingBottom: S.xxl * 2 },
  eyebrow: { color: C.textDim, fontSize: 11, letterSpacing: 3, fontWeight: "600" },
  h1: { color: C.text, fontSize: 28, fontWeight: "800" },
  body: { color: C.textDim, fontSize: 15, lineHeight: 22 },
  dev: { borderColor: C.borderStrong, borderWidth: 1, borderStyle: "dashed", borderRadius: R.md, padding: S.md, marginTop: S.sm },
  devText: { color: C.text, fontSize: 13 },
  code: {
    marginTop: S.lg,
    color: C.text,
    fontSize: 32,
    fontWeight: "700",
    letterSpacing: 12,
    textAlign: "center",
    borderColor: C.borderStrong,
    borderWidth: 1,
    borderRadius: R.md,
    paddingVertical: 14,
    backgroundColor: "rgba(255,255,255,0.05)",
  },
  error: { color: "#f87171", fontSize: 13, marginTop: S.sm },
  change: { color: C.text, fontSize: 14, fontWeight: "600", textDecorationLine: "underline" },
  resend: { color: C.text, fontSize: 14, fontWeight: "600" },
});
