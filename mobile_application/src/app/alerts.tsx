import { router, Stack } from "expo-router";
import { useEffect } from "react";
import { FlatList, Pressable, Text, View } from "react-native";

import { cs } from "@/components/CaseFlowParts";
import { QueryState } from "@/components/QueryState";
import { C, R, S } from "@/constants/theme";
import { useAlerts, useMarkAlertsRead } from "@/lib/api";
import { useSession } from "@/lib/session";

/** Alerts for clients and lawyers: Vakalatnama to sign or signed, drafts, dates, reminders and results. */
export default function Alerts() {
  const role = useSession((s) => s.role);
  const alerts = useAlerts();
  const read = useMarkAlertsRead();
  const unread = alerts.data?.unread ?? 0;
  useEffect(() => {
    if (unread > 0) read.mutate();
    // Mark as read once, when the screen opens with unread alerts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unread > 0]);

  if (!alerts.data) return <QueryState loading={alerts.isLoading} error={alerts.error} onRetry={() => alerts.refetch()} />;
  const open = (id: number | null) => {
    if (!id) return;
    router.push(role === "lawyer" ? { pathname: "/lawyer-case/[id]", params: { id: String(id) } } : { pathname: "/case/[id]", params: { id: String(id) } });
  };
  return (
    <>
      <Stack.Screen options={{ title: "Alerts" }} />
      <FlatList
        data={alerts.data.alerts}
        keyExtractor={(a) => String(a.id)}
        contentContainerStyle={{ padding: S.lg, gap: S.sm }}
        refreshing={alerts.isRefetching}
        onRefresh={() => void alerts.refetch()}
        ListEmptyComponent={<Text style={[cs.body, { textAlign: "center", marginTop: S.xl }]}>No alerts yet.</Text>}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => open(item.enquiryId)}
            style={({ pressed }) => [
              { backgroundColor: C.card, borderWidth: 1, borderColor: item.read ? C.cardBorder : C.borderStrong, borderRadius: R.md, padding: S.md, gap: 4 },
              pressed && { opacity: 0.85 },
            ]}>
            <View style={cs.kv}>
              <Text style={[cs.h2, { fontSize: 15, flexShrink: 1 }]}>
                {!item.read ? "● " : ""}
                {item.title}
              </Text>
              <Text style={cs.small}>{new Date(item.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</Text>
            </View>
            <Text style={cs.body}>{item.body}</Text>
          </Pressable>
        )}
      />
    </>
  );
}
