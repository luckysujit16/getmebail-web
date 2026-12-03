import { router } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";

import { C } from "@/constants/theme";

/**
 * Google sends the user back to getmebail:///oauthredirect after they pick an account.
 * The sign-in screen underneath already receives the result, so this just steps back to it.
 */
export default function OAuthRedirect() {
  useEffect(() => {
    const t = setTimeout(() => (router.canGoBack() ? router.back() : router.replace("/sign-in")), 0);
    return () => clearTimeout(t);
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}>
      <ActivityIndicator color={C.text} />
    </View>
  );
}
