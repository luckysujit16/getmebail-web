import { Tabs } from "expo-router/js-tabs";
import { Text } from "react-native";

import { Logo } from "@/components/Logo";
import { C } from "@/constants/theme";

function icon(glyph: string) {
  return function TabIcon({ color }: { color: unknown }) {
    return <Text style={{ color: color as string, fontSize: 18 }}>{glyph}</Text>;
  };
}

export default function TabLayout() {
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
      <Tabs.Screen name="index" options={{ title: "Home", headerTitle: () => <Logo />, tabBarIcon: icon("⌂") }} />
      <Tabs.Screen name="lawyers" options={{ title: "Find Lawyers", tabBarIcon: icon("⌕") }} />
      <Tabs.Screen name="cases" options={{ title: "My Cases", tabBarIcon: icon("▤") }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: icon("●") }} />
    </Tabs>
  );
}
