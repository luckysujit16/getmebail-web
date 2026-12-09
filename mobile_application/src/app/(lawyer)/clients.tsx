import { RefreshControl, ScrollView, Text, View } from "react-native";

import { APPROVAL, ClientCard, ls } from "@/components/LawyerParts";
import { QueryState } from "@/components/QueryState";
import { C } from "@/constants/theme";
import { STATUS_LABEL, useLawyerHome } from "@/lib/api";
import { formatMoney } from "@/lib/serviceCharge";
import { useSession } from "@/lib/session";

/** Lawyer home: approval status and the clients our team assigned to them. */
export default function LawyerClients() {
  const saved = useSession((s) => s.lawyer);
  const home = useLawyerHome();
  const lawyer = home.data?.lawyer ?? saved;
  if (!lawyer) return <QueryState loading={home.isLoading} error={home.error} onRetry={() => home.refetch()} />;

  const approval = APPROVAL[lawyer.status];
  const clients = home.data?.clients ?? [];
  const waiting = home.data?.waiting ?? 0;
  const cases = home.data?.cases ?? [];

  return (
    <ScrollView
      contentContainerStyle={ls.page}
      refreshControl={<RefreshControl tintColor={C.text} refreshing={home.isRefetching} onRefresh={() => void home.refetch()} />}>
      <View>
        <Text style={[ls.key, { letterSpacing: 3, fontSize: 11 }]}>WELCOME, {lawyer.name.split(" ")[0].toUpperCase()}</Text>
        <Text style={{ color: C.text, fontSize: 26, fontWeight: "800", marginTop: 4 }}>Your clients</Text>
      </View>

      {lawyer.status !== "active" && (
        <View style={[ls.card, { borderColor: approval.color }]}>
          <View style={ls.row}>
            <View style={[ls.dot, { backgroundColor: approval.color }]} />
            <Text style={ls.h2}>{approval.title}</Text>
          </View>
          <Text style={ls.body}>{approval.body}</Text>
        </View>
      )}

      {home.isLoading ? (
        <Text style={ls.body}>Loading…</Text>
      ) : home.error && !home.data ? (
        <QueryState loading={false} error={home.error} onRetry={() => home.refetch()} />
      ) : clients.length === 0 ? (
        <View style={ls.card}>
          <Text style={ls.h2}>No clients yet</Text>
          <Text style={ls.body}>
            {lawyer.status === "active"
              ? "When our team assigns you a client and they pay, their name, number and case details show up here."
              : "Clients will show up here once you're approved."}
          </Text>
        </View>
      ) : (
        clients.map((c) => <ClientCard key={c.requestId} c={c} />)
      )}

      {waiting > 0 && (
        <Text style={ls.small}>
          {waiting === 1 ? "1 more client has" : `${waiting} more clients have`} been assigned to you and will show here once they pay.
        </Text>
      )}

      {cases.length > 0 && (
        <View style={ls.card}>
          <Text style={ls.h2}>Booked cases</Text>
          {cases.map((c) => (
            <View key={c.id} style={{ gap: 4 }}>
              <View style={ls.kv}>
                <Text style={ls.key}>{c.id}</Text>
                <Text style={ls.status}>{STATUS_LABEL[c.status]}</Text>
              </View>
              <Text style={[ls.body, { color: C.text }]}>{c.title}</Text>
              <Text style={ls.small}>
                Client: {c.clientName} · fee {formatMoney(c.fee)} · you receive {formatMoney(c.payout)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
