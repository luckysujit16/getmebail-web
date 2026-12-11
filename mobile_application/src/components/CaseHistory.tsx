// Dates list and timeline, used on the client's and the lawyer's case screens.
import { Text, View } from "react-native";

import { C } from "@/constants/theme";
import { OUTCOME_LABEL, type CaseDate, type Flow } from "@/lib/api";

import { cs } from "./CaseFlowParts";

function status(d: CaseDate) {
  if (d.kind === "filing") return d.status === "scheduled" ? "Filing date" : "Filed";
  if (d.status === "scheduled") return "Upcoming";
  if (d.status === "not_done") return "Hearing not done";
  return d.outcome ? OUTCOME_LABEL[d.outcome] : "Done";
}

export function DatesList({ dates }: { dates: CaseDate[] }) {
  return (
    <View style={{ gap: 10 }}>
      {dates.map((d) => {
        const upcoming = d.status === "scheduled";
        const reason = d.reason === "other" ? d.reasonText : d.reasonLabel;
        return (
          <View key={d.id} style={{ gap: 2 }}>
            <View style={cs.kv}>
              <Text style={[cs.body, { color: upcoming ? C.text : C.textDim, fontWeight: upcoming ? "700" : "400", flexShrink: 1 }]}>
                {d.kind === "filing" ? "Filing" : "Hearing"} · {d.label}
              </Text>
              <Text style={[cs.small, upcoming && d.kind === "hearing" && { color: "#facc15" }, d.outcome === "granted" && { color: C.success }]}>
                {status(d)}
              </Text>
            </View>
            {reason ? (
              <Text style={cs.small}>
                Reason: {reason}
                {d.reason !== "other" && d.reasonText ? ` (${d.reasonText})` : ""}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

export function Timeline({ events }: { events: Flow["events"] }) {
  if (!events.length) return null;
  return (
    <View style={cs.card}>
      <Text style={cs.h2}>History</Text>
      {events.slice(0, 30).map((e, i) => (
        <View key={i} style={{ gap: 2 }}>
          <Text style={cs.small}>{new Date(e.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</Text>
          <Text style={cs.body}>{e.text}</Text>
        </View>
      ))}
    </View>
  );
}
