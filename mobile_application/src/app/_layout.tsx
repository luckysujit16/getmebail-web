import { QueryClientProvider } from "@tanstack/react-query";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";

import { LogoLoader } from "@/components/LogoLoader";
import { C } from "@/constants/theme";
import { queryClient, restoreSession } from "@/lib/api";
import { useSession } from "@/lib/session";

const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, text: C.text, border: C.cardBorder, primary: C.accent },
};

export default function RootLayout() {
  const status = useSession((s) => s.status);
  const role = useSession((s) => s.role);

  useEffect(() => {
    void restoreSession();
  }, []);

  if (status === "loading") {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: "center", justifyContent: "center" }}>
        <LogoLoader size={72} />
      </View>
    );
  }

  const signedIn = status === "signedIn";
  const isClient = signedIn && role === "client";
  const isLawyer = signedIn && role === "lawyer";

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={theme}>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: C.bg },
            headerTintColor: C.text,
            contentStyle: { backgroundColor: C.bg },
          }}>
          {/* Lawyers, cases and profile only exist for signed-in clients. */}
          <Stack.Protected guard={isClient}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="lawyer/[id]" options={{ title: "Lawyer" }} />
            <Stack.Screen name="matches/[id]" options={{ title: "Your lawyers" }} />
            <Stack.Screen name="book/[id]" options={{ title: "Book a case", presentation: "modal" }} />
            <Stack.Screen name="case/[id]" options={{ title: "Your case" }} />
          </Stack.Protected>
          {/* Lawyers get their own menu: My Clients, Fees and Profile, plus a screen to edit their details. */}
          <Stack.Protected guard={isLawyer}>
            <Stack.Screen name="(lawyer)" options={{ headerShown: false }} />
            <Stack.Screen name="lawyer-edit" options={{ title: "Edit" }} />
            <Stack.Screen name="lawyer-case/[id]" options={{ title: "Case" }} />
          </Stack.Protected>
          {/* Alerts for both clients and lawyers. */}
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="alerts" options={{ title: "Alerts" }} />
          </Stack.Protected>
          {/* Sign up / sign in is the first thing a new user sees. */}
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="sign-in" options={{ headerShown: false }} />
            <Stack.Screen name="oauthredirect" options={{ headerShown: false, animation: "none" }} />
          </Stack.Protected>
        </Stack>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
