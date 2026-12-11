import { Tabs } from "expo-router/js-tabs";
import { Text } from "react-native";

import { AlertsBell } from "@/components/AlertsBell";
import { Logo } from "@/components/Logo";
import { C } from "@/constants/theme";
import { useDeviceReminders } from "@/lib/reminders";

function icon(glyph: string) {
  return function TabIcon({ color }: { color: unknown }) {
    return <Text style={{ color: color as string, fontSize: 18 }}>{glyph}</Text>;
  };
}

export const unstable_settings = { initialRouteName: "clients" };

/** Bottom menu for lawyers: their clients, their hearing calendar, their fees, and their profile. */
export default function LawyerTabs() {
  // Reminders on this phone for filing and hearing dates, and push notifications from the server.
  useDeviceReminders();
  return (
    <Tabs
      screenOptions={{
        headerRight: () => <AlertsBell />,
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.text,
        tabBarStyle: { backgroundColor: C.bg, borderTopColor: C.cardBorder },
        tabBarActiveTintColor: C.text,
        tabBarInactiveTintColor: C.textFaint,
        sceneStyle: { backgroundColor: C.bg },
      }}>
      <Tabs.Screen name="clients" options={{ title: "My Clients", headerTitle: () => <Logo />, tabBarIcon: icon("⌂") }} />
      <Tabs.Screen name="calendar" options={{ title: "Calendar", tabBarIcon: icon("▦") }} />
      <Tabs.Screen name="fees" options={{ title: "Fees", tabBarIcon: icon("₹") }} />
      <Tabs.Screen name="account" options={{ title: "Profile", tabBarIcon: icon("●") }} />
    </Tabs>
  );
}
