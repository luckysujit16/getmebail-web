import { useState } from "react";
import { Modal, Pressable, RefreshControl, ScrollView, Text, TextInput, View } from "react-native";
import { router } from "expo-router";

import { APPROVAL, ClientCard, ls } from "@/components/LawyerParts";
import { QueryState } from "@/components/QueryState";
import { C } from "@/constants/theme";
import { Button } from "@/components/Button";
import { errorMessage, STATUS_LABEL, useLawyerFlowAction, useLawyerHome, usePendingUpdates, type PendingUpdate } from "@/lib/api";
import { formatMoney } from "@/lib/serviceCharge";
import { useSession } from "@/lib/session";

/** Lawyer home: approval status and the clients our team assigned to them. */
export default function LawyerClients() {
  const saved = useSession((s) => s.lawyer);
  const home = useLawyerHome();
  const lawyer = home.data?.lawyer ?? saved;
  if (!lawyer) return <QueryState loading={home.isLoading} error={home.error} onRetry={() => home.refetch()} />;

  const approval = APPROVAL[lawyer.status];
  const all = home.data?.clients ?? [];
  const clients = all.filter((c) => !c.progress?.archived);
  const history = all.filter((c) => c.progress?.archived);
  const waiting = home.data?.waiting ?? 0;
  const cases = home.data?.cases ?? [];

  return (
    <>
    <PendingUpdates />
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

      {history.length > 0 && (
        <>
          <Text style={[ls.key, { letterSpacing: 2, fontSize: 11, marginTop: 8 }]}>CASE HISTORY</Text>
          {history.map((c) => (
            <ClientCard key={c.requestId} c={c} />
          ))}
        </>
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
    </>
  );
}

/** Shown when the lawyer opens the app: clients they deal with directly whose dates or hearing results we still need. */
function PendingUpdates() {
  const pending = usePendingUpdates();
  const [hidden, setHidden] = useState(false);
  const list = pending.data ?? [];
  if (!list.length) return null;
  return (
    <Modal visible={!hidden} transparent animationType="fade" onRequestClose={() => setHidden(true)}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.8)", justifyContent: "center", padding: 20 }}>
        <ScrollView style={{ maxHeight: "90%" }} contentContainerStyle={[ls.card, { gap: 14 }]} keyboardShouldPersistTaps="handled">
          <Text style={ls.h2}>Please update your cases</Text>
          <Text style={ls.body}>
            These clients deal with you directly. Add their dates and hearing results so we can keep your record up to date, or dismiss with a reason.
          </Text>
          {list.map((p) => (
            <PendingRow key={p.enquiryId} p={p} onOpen={() => setHidden(true)} />
          ))}
          <Button title="Later" variant="outline" onPress={() => setHidden(true)} />
        </ScrollView>
      </View>
    </Modal>
  );
}

function PendingRow({ p, onOpen }: { p: PendingUpdate; onOpen: () => void }) {
  const act = useLawyerFlowAction(p.enquiryId);
  const [dismissing, setDismissing] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <View style={{ borderWidth: 1, borderColor: C.cardBorder, borderRadius: 12, padding: 12, gap: 8 }}>
      <Text style={[ls.body, { color: C.text, fontWeight: "700" }]}>
        {p.clientName} · {p.practiceArea} · #{p.enquiryId}
      </Text>
      <Text style={ls.small}>{p.why}</Text>
      {dismissing ? (
        <>
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="Why? e.g. client stopped the case"
            placeholderTextColor={C.textFaint}
            maxLength={300}
            style={{ borderWidth: 1, borderColor: C.borderStrong, borderRadius: 10, padding: 10, color: C.text }}
          />
          {act.error && <Text style={{ color: "#f87171", fontSize: 12 }}>{errorMessage(act.error)}</Text>}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable
              disabled={reason.trim().length < 3 || act.isPending}
              onPress={() => act.mutate({ action: "dismiss", reason })}
              style={{ flex: 1, backgroundColor: C.accent, borderRadius: 10, padding: 10, alignItems: "center", opacity: reason.trim().length < 3 ? 0.4 : 1 }}>
              <Text style={{ color: C.onAccent, fontWeight: "700" }}>{act.isPending ? "…" : "Dismiss"}</Text>
            </Pressable>
            <Pressable onPress={() => setDismissing(false)} style={{ flex: 1, borderWidth: 1, borderColor: C.borderStrong, borderRadius: 10, padding: 10, alignItems: "center" }}>
              <Text style={{ color: C.text, fontWeight: "700" }}>Cancel</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable
            onPress={() => {
              onOpen();
              router.push({ pathname: "/lawyer-case/[id]", params: { id: String(p.enquiryId) } });
            }}
            style={{ flex: 1, backgroundColor: C.accent, borderRadius: 10, padding: 10, alignItems: "center" }}>
            <Text style={{ color: C.onAccent, fontWeight: "700" }}>Update now</Text>
          </Pressable>
          <Pressable onPress={() => setDismissing(true)} style={{ flex: 1, borderWidth: 1, borderColor: C.borderStrong, borderRadius: 10, padding: 10, alignItems: "center" }}>
            <Text style={{ color: C.text, fontWeight: "700" }}>Dismiss</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
