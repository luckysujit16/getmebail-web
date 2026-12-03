import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { C, R, S } from "@/constants/theme";
import { errorMessage, googleSignIn, type AuthResult } from "@/lib/api";
import type { Role } from "@/lib/session";

// Closes the Google pop-up on web after it redirects back.
WebBrowser.maybeCompleteAuthSession();

// OAuth client IDs from Google Cloud Console, set in mobile_application/.env
const IDS = {
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
};
const idForThisPlatform = Platform.select({ android: IDS.androidClientId, ios: IDS.iosClientId, default: IDS.webClientId });

type Props = { role: Role; onResult: (r: AuthResult) => void; onError: (message: string) => void };

/** "Continue with Google". Shows a note instead when Google sign-in isn't set up for this platform yet. */
export function GoogleButton(props: Props) {
  if (!idForThisPlatform) {
    return (
      <View>
        <Look disabled onPress={() => {}} label="Continue with Google" />
        <Text style={styles.note}>Google sign-in isn&apos;t set up in this build yet. Use your mobile number for now.</Text>
      </View>
    );
  }
  return <GoogleReady {...props} />;
}

function GoogleReady({ role, onResult, onError }: Props) {
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest(IDS);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!response) return;
    if (response.type !== "success") {
      if (response.type === "error") onError("Google sign-in failed. Please try again.");
      setBusy(false);
      return;
    }
    const idToken = response.params.id_token ?? response.authentication?.idToken;
    if (!idToken) {
      onError("Google didn't return your account details. Please try again.");
      setBusy(false);
      return;
    }
    googleSignIn(idToken, role)
      .then(onResult)
      .catch((e) => onError(errorMessage(e)))
      .finally(() => setBusy(false));
  }, [response]);

  return (
    <Look
      disabled={!request || busy}
      label={busy ? "Signing in with Google…" : "Continue with Google"}
      onPress={() => {
        setBusy(true);
        void promptAsync();
      }}
    />
  );
}

function Look({ label, disabled, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.btn, (pressed || disabled) && { opacity: disabled ? 0.45 : 0.85 }]}>
      <View style={styles.g}>
        <Text style={styles.gText}>G</Text>
      </View>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: S.md,
    backgroundColor: "#ffffff",
    borderRadius: R.md,
    paddingVertical: 14,
  },
  g: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#000", alignItems: "center", justifyContent: "center" },
  gText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  label: { color: "#000", fontSize: 15, fontWeight: "700" },
  note: { color: C.textFaint, fontSize: 12, marginTop: S.sm, textAlign: "center" },
});
