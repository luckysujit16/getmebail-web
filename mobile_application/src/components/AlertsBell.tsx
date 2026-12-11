import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { C } from "@/constants/theme";
import { useAlerts } from "@/lib/api";

/** Bell in the header with the number of unread alerts. */
export function AlertsBell() {
  const alerts = useAlerts();
  const n = alerts.data?.unread ?? 0;
  return (
    <Pressable onPress={() => router.push("/alerts")} hitSlop={10} style={{ paddingHorizontal: 14 }} accessibilityLabel={`Alerts, ${n} unread`}>
      <Text style={{ fontSize: 20, color: C.text }}>🔔</Text>
      {n > 0 && (
        <View
          style={{
            position: "absolute",
            right: 6,
            top: -4,
            minWidth: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: "#ef4444",
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 4,
          }}>
          <Text style={{ color: "#fff", fontSize: 11, fontWeight: "800" }}>{n > 9 ? "9+" : n}</Text>
        </View>
      )}
    </Pressable>
  );
}
