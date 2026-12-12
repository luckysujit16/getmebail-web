import * as DocumentPicker from "expo-document-picker";
import { Stack, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, RefreshControl, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/Button";
import { Choice, cs, Field, FileActions, FlowSteps, MonthCalendar, prettyDate, SmallButton, TimePicker, todayIst } from "@/components/CaseFlowParts";
import { DatesList, Timeline } from "@/components/CaseHistory";
import { QueryState } from "@/components/QueryState";
import { C } from "@/constants/theme";
import {
  errorMessage,
  OUTCOME_LABEL,
  REASONS,
  useLawyerFlow,
  useLawyerFlowAction,
  useUploadDraft,
  type Flow,
  type PickedFile,
  type Reason,
} from "@/lib/api";
import { googleCalendarUrl } from "@/lib/reminders";
import { formatMoney } from "@/lib/serviceCharge";

/**
 * A lawyer's case. Through GetMeBail: send the Vakalatnama, upload the application draft, set the filing and hearing dates,
 * then report each hearing. Direct deals: dates and results only, so GetMeBail can keep your statistics.
 */
export default function LawyerCase() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const enquiryId = Number(id);
  const flow = useLawyerFlow(enquiryId);
  if (!flow.data) return <QueryState loading={flow.isLoading} error={flow.error} onRetry={() => flow.refetch()} />;
  const f = flow.data;
  const phone = f.client.phone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");

  return (
    <ScrollView
      contentContainerStyle={cs.page}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl tintColor={C.text} refreshing={flow.isRefetching} onRefresh={() => void flow.refetch()} />}>
      <Stack.Screen options={{ title: `Case #${f.enquiryId}` }} />
      <View style={{ gap: 4 }}>
        <Text style={cs.eyebrow}>
          {f.practiceArea.toUpperCase()} · {f.city.toUpperCase()}
        </Text>
        <Text style={cs.h1}>{f.client.name || "Client"}</Text>
        <Text style={cs.body}>
          {[f.court, f.courtName].filter(Boolean).join(" · ")} · {f.mode === "getmebail" ? "Through GetMeBail" : "Dealing with you directly"}
        </Text>
        {f.client.phone ? (
          <Text style={[cs.body, { color: C.text }]} onPress={() => void Linking.openURL(`tel:${f.client.phone}`)}>
            📞 Call {phone}
          </Text>
        ) : null}
      </View>
      <FlowSteps flow={f} />

      {f.outcome && (
        <View style={[cs.card, { borderColor: f.outcome === "granted" ? C.success : "#f87171" }]}>
          <Text style={cs.h2}>{OUTCOME_LABEL[f.outcome]}</Text>
          <Text style={cs.body}>This case is closed and moved to your case history.</Text>
        </View>
      )}
      {f.mode === "getmebail" && <VakalatnamaCard f={f} />}
      {f.mode === "getmebail" && f.vakalatnama.status === "signed" && <DraftCard f={f} />}
      {f.hearingToUpdate && <HearingCard f={f} />}
      {(f.stage === "dates" || f.stage === "hearing") && <DatesCard f={f} />}
      {f.dates.length > 0 && (
        <View style={cs.card}>
          <Text style={cs.h2}>Dates</Text>
          <DatesList dates={f.dates} />
        </View>
      )}
      {f.mode === "getmebail" && f.payment.caseFee != null && (
        <View style={cs.card}>
          <Text style={cs.h2}>Your fee</Text>
          <View style={cs.kv}>
            <Text style={cs.key}>Case fee</Text>
            <Text style={cs.val}>{formatMoney(f.payment.caseFee)}</Text>
          </View>
          <View style={cs.kv}>
            <Text style={cs.key}>Aggregator fee deducted</Text>
            <Text style={cs.val}>{formatMoney(f.payment.aggregatorPaid)}</Text>
          </View>
          <View style={cs.kv}>
            <Text style={cs.key}>Client pays into escrow</Text>
            <Text style={cs.val}>{formatMoney(f.payment.amountDue ?? 0)}</Text>
          </View>
          <View style={cs.kv}>
            <Text style={cs.key}>You receive</Text>
            <Text style={[cs.val, { fontWeight: "700" }]}>{formatMoney(f.payment.lawyerPayout ?? 0)}</Text>
          </View>
          <View style={cs.kv}>
            <Text style={cs.key}>Status</Text>
            <Text style={cs.val}>{f.payment.escrowLabel}</Text>
          </View>
          <Text style={cs.small}>GetMeBail holds the client's payment and releases what you receive after you update the result.</Text>
        </View>
      )}
      <Timeline events={f.events} />
    </ScrollView>
  );
}

function VakalatnamaCard({ f }: { f: Flow }) {
  const act = useLawyerFlowAction(f.enquiryId);
  const vk = f.vakalatnama;
  const d = vk.details;
  const [caseNumber, setCaseNumber] = useState(d?.caseNumber ?? "");
  const [policeStation, setPoliceStation] = useState(d?.policeStation ?? "");
  const [clientRole, setClientRole] = useState(d?.clientRole ?? "Applicant / Accused");
  const [opposingParty, setOpposingParty] = useState(d?.opposingParty ?? "State");
  const [editing, setEditing] = useState(vk.status === "not_sent");
  const send = () => act.mutate({ action: "vakalatnama", caseNumber, policeStation, clientRole, opposingParty }, { onSuccess: () => setEditing(false) });

  return (
    <View style={[cs.card, f.stage === "vakalatnama" && cs.cardActive]}>
      <View style={cs.kv}>
        <Text style={cs.h2}>1. Vakalatnama</Text>
        {vk.status === "signed" ? <Text style={cs.ok}>Signed ✓</Text> : vk.status === "sent" ? <Text style={cs.warn}>Waiting for client</Text> : null}
      </View>
      {vk.status === "signed" ? (
        <>
          <Text style={cs.small}>
            Signed with Aadhaar eSign by {vk.signerName} on {vk.signedAt ? new Date(vk.signedAt).toLocaleString("en-IN") : ""}.
          </Text>
          {vk.signedFile && <FileActions file={vk.signedFile} label="Signed Vakalatnama" />}
        </>
      ) : (
        <>
          <Text style={cs.body}>
            We fill GetMeBail's Vakalatnama with your details and the client's, and send it to the client to sign with Aadhaar. You get an alert once
            it's signed.
          </Text>
          {vk.status === "sent" && vk.file && <FileActions file={vk.file} label="Vakalatnama sent to client" />}
          {editing ? (
            <View style={{ gap: 10 }}>
              <Field label="Case / FIR / application no. (optional)" value={caseNumber} onChangeText={setCaseNumber} maxLength={80} />
              <Field label="Police station (optional)" value={policeStation} onChangeText={setPoliceStation} maxLength={120} />
              <Field label="Client is the" value={clientRole} onChangeText={setClientRole} maxLength={60} />
              <Field label="Other side" value={opposingParty} onChangeText={setOpposingParty} maxLength={120} />
              {act.error && <Text style={cs.error}>{errorMessage(act.error)}</Text>}
              <Button
                title={act.isPending ? "Sending…" : vk.status === "sent" ? "Send again" : "Send Vakalatnama"}
                disabled={act.isPending}
                onPress={send}
              />
            </View>
          ) : (
            <SmallButton title="Change details and send again" onPress={() => setEditing(true)} />
          )}
        </>
      )}
    </View>
  );
}

function DraftCard({ f }: { f: Flow }) {
  const upload = useUploadDraft(f.enquiryId);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [note, setNote] = useState("");
  const latest = f.drafts[0];
  const approved = f.drafts.find((d) => d.status === "approved");
  const canUpload = f.stage === "application" && latest?.status !== "pending";

  const pick = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setFile({ uri: a.uri, name: a.name, mimeType: a.mimeType, file: (a as { file?: Blob }).file });
  };

  return (
    <View style={[cs.card, f.stage === "application" && cs.cardActive]}>
      <View style={cs.kv}>
        <Text style={cs.h2}>2. Application draft</Text>
        {approved ? <Text style={cs.ok}>Approved ✓</Text> : latest?.status === "pending" ? <Text style={cs.warn}>With client</Text> : null}
      </View>
      {latest?.status === "changes_requested" && f.stage === "application" && (
        <View style={[cs.file, { borderColor: "#facc15" }]}>
          <Text style={cs.warn}>Client asked for changes</Text>
          <Text style={cs.body}>{latest.clientComment}</Text>
        </View>
      )}
      {latest?.file && <FileActions file={latest.file} label={`Draft v${latest.version}${latest.status === "approved" ? " (approved)" : ""}`} />}
      {canUpload && (
        <View style={{ gap: 10 }}>
          <Text style={cs.body}>
            {latest ? "Upload the corrected application." : "Prepare the application in Word or PDF and upload it here. The client reads it and approves it or asks for changes."}
          </Text>
          <SmallButton title={file ? `📎 ${file.name}` : "Choose file (PDF or Word)"} onPress={() => void pick()} />
          <Field label="Note for the client (optional)" value={note} onChangeText={setNote} multiline maxLength={1000} />
          {upload.error && <Text style={cs.error}>{errorMessage(upload.error)}</Text>}
          <Button
            title={upload.isPending ? "Uploading…" : "Upload for client review"}
            disabled={!file || upload.isPending}
            onPress={() => file && upload.mutate({ file, note }, { onSuccess: () => (setFile(null), setNote("")) })}
          />
        </View>
      )}
      {f.drafts.length > 1 && <Text style={cs.small}>{f.drafts.length} versions uploaded.</Text>}
    </View>
  );
}

function DatesCard({ f }: { f: Flow }) {
  const act = useLawyerFlowAction(f.enquiryId);
  const first = f.stage === "dates";
  const [open, setOpen] = useState(first);
  const [filingDate, setFilingDate] = useState<string | null>(f.filingDate);
  const [hearingDate, setHearingDate] = useState<string | null>(f.nextHearing?.date ?? null);
  const [hearingTime, setHearingTime] = useState<string | null>(f.nextHearing?.time ?? null);
  const next = f.nextHearing;

  return (
    <View style={[cs.card, first && cs.cardActive]}>
      <Text style={cs.h2}>{f.mode === "getmebail" ? "3. " : ""}Filing and hearing dates</Text>
      {next && !open && (
        <>
          <Text style={cs.body}>
            Next hearing: <Text style={{ color: C.text, fontWeight: "700" }}>{next.label}</Text>
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <SmallButton
              title="Add to Google Calendar"
              onPress={() =>
                void Linking.openURL(
                  googleCalendarUrl({
                    date: next.date,
                    time: next.time,
                    title: `Hearing: ${f.client.name} (${f.practiceArea})`,
                    where: [f.courtName || f.court, f.city].filter(Boolean).join(", "),
                    enquiryId: f.enquiryId,
                  }),
                )
              }
            />
            {!f.hearingToUpdate && <SmallButton title="Change dates" onPress={() => setOpen(true)} />}
          </View>
          {!f.hearingToUpdate && <Text style={cs.small}>You can update the result on {prettyDate(next.date)}.</Text>}
        </>
      )}
      {open && (
        <View style={{ gap: 10 }}>
          <Text style={cs.body}>
            {first
              ? "The client sees these dates, and both of you get a reminder one day before and on the day."
              : "Change the filing date or the next hearing. The client is told about the change."}
          </Text>
          <Text style={cs.label}>FILING DATE {filingDate ? `· ${prettyDate(filingDate)}` : "(optional)"}</Text>
          <MonthCalendar value={filingDate} onChange={setFilingDate} />
          <Text style={cs.label}>HEARING DATE {hearingDate ? `· ${prettyDate(hearingDate)}` : ""}</Text>
          <MonthCalendar value={hearingDate} onChange={setHearingDate} min={todayIst()} />
          <Text style={cs.label}>HEARING TIME</Text>
          <TimePicker value={hearingTime} onChange={setHearingTime} />
          {act.error && <Text style={cs.error}>{errorMessage(act.error)}</Text>}
          <Button
            title={act.isPending ? "Saving…" : "Save dates"}
            disabled={!hearingDate || !hearingTime || act.isPending}
            onPress={() =>
              hearingDate &&
              hearingTime &&
              act.mutate({ action: "dates", filingDate: filingDate ?? undefined, hearingDate, hearingTime }, { onSuccess: () => setOpen(false) })
            }
          />
          {!first && <Button title="Cancel" variant="outline" onPress={() => setOpen(false)} />}
        </View>
      )}
    </View>
  );
}

function HearingCard({ f }: { f: Flow }) {
  const act = useLawyerFlowAction(f.enquiryId);
  const h = f.hearingToUpdate!;
  const [done, setDone] = useState<"yes" | "no" | null>(null);
  const [outcome, setOutcome] = useState<"granted" | "rejected" | "next_date" | null>(null);
  const [reason, setReason] = useState<Reason | null>(null);
  const [reasonText, setReasonText] = useState("");
  const [nextDate, setNextDate] = useState<string | null>(null);
  const [nextTime, setNextTime] = useState<string | null>(null);
  const needsNext = done === "no" || outcome === "next_date";
  const ready =
    done === "yes" && (outcome === "granted" || outcome === "rejected")
      ? true
      : needsNext && !!reason && (reason !== "other" || reasonText.trim().length >= 3) && !!nextDate && !!nextTime;

  const submit = () =>
    act.mutate({
      action: "hearing",
      done: done === "yes",
      outcome: done === "yes" ? outcome! : undefined,
      reason: needsNext ? reason! : undefined,
      reasonText: needsNext ? reasonText : undefined,
      nextDate: needsNext ? nextDate! : undefined,
      nextTime: needsNext ? nextTime! : undefined,
    });

  return (
    <View style={[cs.card, { borderColor: "#facc15" }]}>
      <Text style={cs.h2}>Update the hearing</Text>
      <Text style={cs.body}>
        Hearing on <Text style={{ color: C.text, fontWeight: "700" }}>{h.label}</Text>. Did the hearing happen?
      </Text>
      <Choice
        options={[
          ["yes", "Hearing done"],
          ["no", "Hearing not done"],
        ]}
        value={done}
        onChange={(v) => (setDone(v), setOutcome(null))}
      />
      {done === "yes" && (
        <>
          <Text style={cs.label}>WHAT WAS THE OUTCOME?</Text>
          <Choice
            options={[
              ["granted", "Bail granted"],
              ["rejected", "Bail rejected"],
              ["next_date", "Next date"],
            ]}
            value={outcome}
            onChange={setOutcome}
          />
        </>
      )}
      {needsNext && (
        <>
          <Text style={cs.label}>REASON FOR THE NEXT DATE</Text>
          <Choice options={Object.entries(REASONS) as [Reason, string][]} value={reason} onChange={setReason} />
          {reason === "other" && <Field label="Reason" value={reasonText} onChangeText={setReasonText} maxLength={500} />}
          <Text style={cs.label}>NEXT HEARING DATE {nextDate ? `· ${prettyDate(nextDate)}` : ""}</Text>
          <MonthCalendar value={nextDate} onChange={setNextDate} min={todayIst()} />
          <Text style={cs.label}>TIME</Text>
          <TimePicker value={nextTime} onChange={setNextTime} />
        </>
      )}
      {(outcome === "granted" || outcome === "rejected") && (
        <Text style={cs.small}>This closes the case and moves it to your case history. The client is told straight away.</Text>
      )}
      {act.error && <Text style={cs.error}>{errorMessage(act.error)}</Text>}
      <Button title={act.isPending ? "Saving…" : "Save hearing update"} disabled={!ready || act.isPending} onPress={submit} />
    </View>
  );
}
