import { Tabs } from "expo-router/js-tabs";
import { Text } from "react-native";

import { Logo } from "@/components/Logo";
import { C } from "@/constants/theme";

function icon(glyph: string) {
  return function TabIcon({ color }: { color: unknown }) {
    return <Text style={{ color: color as string, fontSize: 18 }}>{glyph}</Text>;
  };
}

export const unstable_settings = { initialRouteName: "clients" };

/** Bottom menu for lawyers: their clients, their fees, and their profile. */
export default function LawyerTabs() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.text,
        tabBarStyle: { backgroundColor: C.bg, borderTopColor: C.cardBorder },
        tabBarActiveTintColor: C.text,
        tabBarInactiveTintColor: C.textFaint,
        sceneStyle: { backgroundColor: C.bg },
      }}>
      <Tabs.Screen name="clients" options={{ title: "My Clients", headerTitle: () => <Logo />, tabBarIcon: icon("⌂") }} />
      <Tabs.Screen name="fees" options={{ title: "Fees", tabBarIcon: icon("₹") }} />
      <Tabs.Screen name="account" options={{ title: "Profile", tabBarIcon: icon("●") }} />
    </Tabs>
  );
}
