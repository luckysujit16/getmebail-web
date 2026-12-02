import { useLocalSearchParams } from "expo-router";
import { useDeferredValue, useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { LawyerCard } from "@/components/LawyerCard";
import { C, R, S } from "@/constants/theme";
import { QueryState } from "@/components/QueryState";
import { useLawyers } from "@/lib/api";
import { PRACTICE_AREAS } from "@/lib/lawyers";

export default function Lawyers() {
  const params = useLocalSearchParams<{ q?: string; area?: string }>();
  const [q, setQ] = useState(params.q ?? "");
  const [area, setArea] = useState<string | null>(params.area ?? null);

  const search = useDeferredValue(q.trim());
  const lawyers = useLawyers({ q: search, area });
  const list = lawyers.data ?? [];

  return (
    <FlatList
      data={list}
      keyExtractor={(l) => l.id}
      contentContainerStyle={styles.page}
      ListHeaderComponent={
        <View style={{ gap: S.md }}>
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search name, city or practice area"
            placeholderTextColor={C.textFaint}
            style={styles.input}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm }}>
            {["All", ...PRACTICE_AREAS].map((a) => {
              const active = a === "All" ? area === null : area === a;
              return (
                <Pressable
                  key={a}
                  onPress={() => setArea(a === "All" ? null : a)}
                  style={[styles.chip, active && styles.chipActive]}>
                  <Text style={[styles.chipText, active && { color: C.onAccent }]}>{a}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <QueryState loading={lawyers.isLoading} error={lawyers.error} onRetry={() => lawyers.refetch()} />
          {lawyers.isSuccess && (
            <Text style={styles.count}>
              {list.length} lawyer{list.length === 1 ? "" : "s"}
            </Text>
          )}
        </View>
      }
      ItemSeparatorComponent={() => <View style={{ height: S.md }} />}
      renderItem={({ item }) => <LawyerCard lawyer={item} />}
      ListEmptyComponent={lawyers.isSuccess ? <Text style={styles.empty}>No lawyers match your search.</Text> : undefined}
      refreshing={lawyers.isRefetching}
      onRefresh={() => lawyers.refetch()}
    />
  );
}

const styles = StyleSheet.create({
  page: { padding: S.lg, gap: S.md, paddingBottom: S.xxl },
  input: {
    backgroundColor: "rgba(255,255,255,0.05)",
    borderColor: C.borderStrong,
    borderWidth: 1,
    borderRadius: R.md,
    color: C.text,
    paddingHorizontal: S.lg,
    paddingVertical: 12,
    fontSize: 15,
  },
  chip: { borderColor: C.borderStrong, borderWidth: 1, borderRadius: R.pill, paddingHorizontal: 14, paddingVertical: 7 },
  chipActive: { backgroundColor: C.accent, borderColor: C.accent },
  chipText: { color: C.text, fontSize: 13 },
  count: { color: C.textFaint, fontSize: 12, marginBottom: S.xs },
  empty: { color: C.textDim, textAlign: "center", marginTop: S.xxl },
});
