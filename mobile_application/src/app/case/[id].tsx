import * as WebBrowser from "expo-web-browser";
import { Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, RefreshControl, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { cs, Field, FileActions, FlowSteps } from "@/components/CaseFlowParts";
import { DatesList, Timeline } from "@/components/CaseHistory";
import { QueryState } from "@/components/QueryState";
import { C } from "@/constants/theme";
import { errorMessage, OUTCOME_LABEL, useClientFlow, useClientFlowAction, type Flow } from "@/lib/api";
import { formatMoney } from "@/lib/serviceCharge";

/**
 * The client's case after paying the aggregator fee.
 * Through GetMeBail: sign the Vakalatnama with Aadhaar, approve the application draft, see the dates, pay the case fee
 * (held by GetMeBail until the result), follow the hearings. Direct deals: dates and result as the lawyer reports them.
 */
export default function ClientCase() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const enquiryId = Number(id);
  const flow = useClientFlow(enquiryId);
  if (!flow.data) return <QueryState loading={flow.isLoading} error={flow.error} onRetry={() => flow.refetch()} />;
  const f = flow.data;

  return (
    <ScrollView
      contentContainerStyle={cs.page}
      refreshControl={<RefreshControl tintColor={C.text} refreshing={flow.isRefetching} onRefresh={() => void flow.refetch()} />}>
      <Stack.Screen options={{ title: `Case #${f.enquiryId}` }} />
      <View style={{ gap: 4 }}>
        <Text style={cs.eyebrow}>
          {f.practiceArea.toUpperCase()} · {f.city.toUpperCase()}
        </Text>
        <Text style={cs.h1}>{f.stage === "closed" ? "Case closed" : "Your case"}</Text>
        <Text style={cs.body}>
          {f.lawyer.name}
          {f.lawyer.phone ? (
            <Text style={{ color: C.text }} onPress={() => void Linking.openURL(`tel:${f.lawyer.phone}`)}>
              {"  "}📞 Call
            </Text>
          ) : null}
        </Text>
      </View>
      <FlowSteps flow={f} />

      {f.outcome && <Result f={f} />}
      {f.mode === "getmebail" && <VakalatnamaCard f={f} onSigned={() => void flow.refetch()} />}
      {f.mode === "getmebail" && f.stage !== "vakalatnama" && <DraftCard f={f} />}
      {f.mode === "direct" && (
        <View style={cs.card}>
          <Text style={cs.h2}>Dealing directly with your lawyer</Text>
          <Text style={cs.body}>Your lawyer updates the filing date, hearing dates and the result here, and we remind you before each date.</Text>
        </View>
      )}
      {(f.dates.length > 0 || f.stage === "dates") && (
        <View style={cs.card}>
          <Text style={cs.h2}>Dates</Text>
          {f.dates.length === 0 ? (
            <Text style={cs.body}>Your lawyer will add the filing date and hearing date here.</Text>
          ) : (
            <DatesList dates={f.dates} />
          )}
          {f.nextHearing && <Text style={cs.small}>We'll remind you one day before and on the day.</Text>}
        </View>
      )}
      {f.mode === "getmebail" && f.payment.escrowStatus !== "none" && <PaymentCard f={f} />}
      <Timeline events={f.events} />
    </ScrollView>
  );
}

function Result({ f }: { f: Flow }) {
  const won = f.outcome === "granted";
  return (
    <View style={[cs.card, { borderColor: won ? C.success : "#f87171" }]}>
      <Text style={[cs.h2, { color: won ? C.success : "#f87171" }]}>{OUTCOME_LABEL[f.outcome!]}</Text>
      <Text style={cs.body}>
        {won ? "Your bail was granted." : "Your bail application was rejected. Talk to your lawyer about what to do next."} This case is now in your case
        history.
      </Text>
    </View>
  );
}

function VakalatnamaCard({ f, onSigned }: { f: Flow; onSigned: () => void }) {
  const act = useClientFlowAction(f.enquiryId);
  const vk = f.vakalatnama;
  const sign = async () => {
    const res = await act.mutateAsync({ action: "sign" });
    if ("url" in res) {
      await WebBrowser.openBrowserAsync(res.url).catch(() => Linking.openURL(res.url));
      onSigned();
    }
  };
  return (
    <View style={[cs.card, f.stage === "vakalatnama" && cs.cardActive]}>
      <View style={cs.kv}>
        <Text style={cs.h2}>1. Vakalatnama</Text>
        {vk.status === "signed" ? <Text style={cs.ok}>Signed ✓</Text> : vk.status === "sent" ? <Text style={cs.warn}>Sign now</Text> : null}
      </View>
      {vk.status === "not_sent" && <Text style={cs.body}>Your lawyer will send the Vakalatnama for you to sign. We'll alert you.</Text>}
      {(vk.status === "sent" || vk.status === "failed") && (
        <>
          <Text style={cs.body}>
            Your Vakalatnama lets {f.lawyer.name} appear for you in court. Read it, then sign it with Aadhaar eSign. You'll get an OTP on the mobile linked
            to your Aadhaar.
          </Text>
          {vk.file && <FileActions file={vk.file} label="Vakalatnama (to sign)" />}
          {vk.status === "failed" && <Text style={cs.error}>The last signing didn't go through. Please try again.</Text>}
          {act.error && <Text style={cs.error}>{errorMessage(act.error)}</Text>}
          <Button title={act.isPending ? "Opening…" : "Sign with Aadhaar"} disabled={act.isPending} onPress={() => void sign()} />
          {vk.provider === "mock" && <Text style={cs.small}>Test mode: use any name and the OTP 123456. This screen updates by itself once you've signed.</Text>}
        </>
      )}
      {vk.status === "signed" && (
        <>
          <Text style={cs.small}>
            Signed by {vk.signerName} on {vk.signedAt ? new Date(vk.signedAt).toLocaleString("en-IN") : ""}.
          </Text>
          {vk.signedFile && <FileActions file={vk.signedFile} label="Signed Vakalatnama" />}
        </>
      )}
    </View>
  );
}

function DraftCard({ f }: { f: Flow }) {
  const act = useClientFlowAction(f.enquiryId);
  const [asking, setAsking] = useState(false);
  const [comment, setComment] = useState("");
  const latest = f.drafts[0];
  const approved = f.drafts.find((d) => d.status === "approved");
  return (
    <View style={[cs.card, f.stage === "application" && cs.cardActive]}>
      <View style={cs.kv}>
        <Text style={cs.h2}>2. Application</Text>
        {approved ? <Text style={cs.ok}>Approved ✓</Text> : latest?.status === "pending" ? <Text style={cs.warn}>Review now</Text> : null}
      </View>
      {!latest && <Text style={cs.body}>Your lawyer is preparing the application. We'll alert you when it's ready to read.</Text>}
      {latest && (
        <>
          {latest.file && <FileActions file={latest.file} label={`Application draft v${latest.version}`} />}
          {latest.note ? <Text style={cs.body}>Lawyer's note: {latest.note}</Text> : null}
          {latest.status === "pending" && !asking && (
            <View style={{ gap: 8 }}>
              <Button
                title={act.isPending ? "Please wait…" : "Approve application"}
                disabled={act.isPending}
                onPress={() => act.mutate({ action: "review", draftId: latest.id, approve: true })}
              />
              <Button title="Ask for changes" variant="outline" onPress={() => setAsking(true)} />
            </View>
          )}
          {latest.status === "pending" && asking && (
            <View style={{ gap: 8 }}>
              <Field label="What should your lawyer change?" value={comment} onChangeText={setComment} multiline maxLength={2000} />
              <Button
                title={act.isPending ? "Sending…" : "Send to lawyer"}
                disabled={act.isPending || comment.trim().length < 3}
                onPress={() =>
                  act.mutate(
                    { action: "review", draftId: latest.id, approve: false, comment },
                    { onSuccess: () => (setAsking(false), setComment("")) },
                  )
                }
              />
              <Button title="Cancel" variant="outline" onPress={() => setAsking(false)} />
            </View>
          )}
          {latest.status === "changes_requested" && (
            <Text style={cs.body}>You asked for changes{latest.clientComment ? `: "${latest.clientComment}"` : ""}. Your lawyer will upload a new draft.</Text>
          )}
          {act.error && <Text style={cs.error}>{errorMessage(act.error)}</Text>}
          {f.drafts.length > 1 && <Text style={cs.small}>{f.drafts.length} versions so far.</Text>}
        </>
      )}
    </View>
  );
}

function PaymentCard({ f }: { f: Flow }) {
  const act = useClientFlowAction(f.enquiryId);
  const due = f.payment.escrowStatus === "due";
  const amount = f.payment.amountDue ?? 0;
  const row = (k: string, v: string, bold?: boolean) => (
    <View style={cs.kv}>
      <Text style={bold ? [cs.body, { color: C.text, fontWeight: "700" }] : cs.key}>{k}</Text>
      <Text style={bold ? { color: C.text, fontWeight: "800", fontSize: 17 } : cs.val}>{v}</Text>
    </View>
  );
  return (
    <View style={[cs.card, due && { borderColor: "#facc15" }]}>
      <Text style={cs.h2}>Case fee</Text>
      {row("Lawyer's case fee", formatMoney(f.payment.caseFee ?? 0))}
      {row("Aggregator fee deducted", `− ${formatMoney(f.payment.aggregatorPaid)}`)}
      {row(due ? "Remaining to pay" : "Remaining fee", formatMoney(amount), true)}
      {due ? (
        <>
          <Text style={cs.body}>
            Pay the remaining fee to GetMeBail now. We hold it safely and pay your lawyer only after they update the result of your case.
          </Text>
          {act.error && <Text style={cs.error}>{errorMessage(act.error)}</Text>}
          <Button title={act.isPending ? "Please wait…" : `Pay ${formatMoney(amount)}`} disabled={act.isPending} onPress={() => act.mutate({ action: "pay" })} />
          <Text style={cs.small}>Test mode: no money is charged yet.</Text>
        </>
      ) : (
        <Text style={cs.ok}>
          {f.payment.escrowStatus === "refunded"
            ? "Refunded to you."
            : amount === 0
              ? "Nothing more to pay."
              : f.payment.escrowStatus === "held"
                ? "Paid. Held safely by GetMeBail until your result."
                : "Paid."}
        </Text>
      )}
    </View>
  );
}
