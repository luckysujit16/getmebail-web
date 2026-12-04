import { router } from "expo-router";
import { FlatList, StyleSheet, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { CaseSteps } from "@/components/CaseSteps";
import { QueryState } from "@/components/QueryState";
import { C, R, S } from "@/constants/theme";
import { STATUS_LABEL, stepsDone, useCases } from "@/lib/api";
import { formatMoney } from "@/lib/serviceCharge";

export default function Cases() {
  const cases = useCases();

  if (cases.isLoading || cases.error) {
    return <QueryState loading={cases.isLoading} error={cases.error} onRetry={() => cases.refetch()} />;
  }

  if (!cases.data?.length) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>No cases yet</Text>
        <Text style={styles.emptyBody}>Once a lawyer takes up your case, it will show up here.</Text>
        <Button title="Go to my requests" variant="outline" onPress={() => router.push("/")} />
      </View>
    );
  }

  return (
    <FlatList
      data={cases.data}
      keyExtractor={(c) => c.id}
      contentContainerStyle={{ padding: S.lg, gap: S.md }}
      refreshing={cases.isRefetching}
      onRefresh={() => cases.refetch()}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.id}>{item.id}</Text>
            <Text style={styles.status}>{STATUS_LABEL[item.status]}</Text>
          </View>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.sub}>
            {item.lawyerName} · {formatMoney(item.fee)}
          </Text>
          <Text style={styles.date}>{new Date(item.createdAt).toLocaleDateString("en-IN")}</Text>
          <View style={{ marginTop: S.sm }}>
            <CaseSteps done={stepsDone(item.status)} />
          </View>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, justifyContent: "center", padding: S.xl, gap: S.md },
  emptyTitle: { color: C.text, fontSize: 22, fontWeight: "700", textAlign: "center" },
  emptyBody: { color: C.textDim, fontSize: 14, textAlign: "center", marginBottom: S.md },
  card: { backgroundColor: C.card, borderColor: C.cardBorder, borderWidth: 1, borderRadius: R.lg, padding: S.lg, gap: 4 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  id: { color: C.textFaint, fontSize: 12, letterSpacing: 1 },
  status: { color: C.success, fontSize: 12, fontWeight: "700" },
  title: { color: C.text, fontSize: 16, fontWeight: "700", marginTop: 4 },
  sub: { color: C.textDim, fontSize: 13 },
  date: { color: C.textFaint, fontSize: 12, marginTop: 4 },
});
