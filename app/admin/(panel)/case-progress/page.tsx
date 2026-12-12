import Link from "next/link";
import { ESCROW_LABEL, listFlowsAdmin, STAGE_LABEL } from "@/lib/caseflow/flow";
import { formatMoney } from "@/lib/commission";
import LiveFilters from "../LiveFilters";
import { PageTitle, StatusPill, td, th } from "../ui";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ stage?: string; escrow?: string }> };

/** Every case after the client paid the aggregator fee: where it stands, the next hearing, the case fee in escrow and the result. */
export default async function CaseProgress({ searchParams }: Props) {
  const sp = await searchParams;
  const rows = await listFlowsAdmin({ stage: sp.stage, escrow: sp.escrow });
  return (
    <>
      <PageTitle title="Case progress" />
      <p className="-mt-4 mb-6 text-sm text-white/60">
        Cases after the client paid the aggregator fee. Through GetMeBail: Vakalatnama, application draft, dates, case fee in escrow, hearings and
        result. Direct deals: the dates and result the lawyer reports.
      </p>
      <LiveFilters
        selects={[
          { name: "stage", label: "Stage", className: "!w-52", options: [["", "All stages"], ...Object.entries(STAGE_LABEL)] },
          { name: "escrow", label: "Case fee", className: "!w-60", options: [["", "Any payment status"], ...Object.entries(ESCROW_LABEL)] },
        ]}
      />
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[1100px] text-sm">
          <thead className="border-b border-white/10">
            <tr>
              <th className={th}>Request</th>
              <th className={th}>Client / lawyer</th>
              <th className={th}>Handled</th>
              <th className={th}>Stage</th>
              <th className={th}>Next hearing</th>
              <th className={th}>Case fee</th>
              <th className={th}>Result</th>
              <th className={th}></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rows.map((r) => (
              <tr key={r.enquiryId}>
                <td className={td}>
                  <p className="font-mono text-xs text-white/60">#{r.enquiryId}</p>
                  <p className="text-xs text-white/50">{r.practiceArea} · {r.city}</p>
                </td>
                <td className={td}>
                  <p className="font-semibold">{r.clientName || "—"}</p>
                  <Link href={`/admin/lawyers/${r.lawyerId}/`} className="text-xs text-white/60 hover:underline">{r.lawyerName}</Link>
                </td>
                <td className={td}>{r.mode === "getmebail" ? "Through GetMeBail" : "Direct with lawyer"}</td>
                <td className={td}>
                  <StatusPill status={r.stage === "closed" ? "closed" : r.stage} />
                  {r.mode === "direct" && r.dismissReason && <p className="mt-1 max-w-[16rem] text-xs text-white/50">Reminder dismissed: {r.dismissReason}</p>}
                </td>
                <td className={td}>{r.nextHearing ?? <span className="text-white/40">—</span>}</td>
                <td className={td}>
                  {r.mode === "getmebail" && r.caseFee != null ? (
                    <>
                      <p>{formatMoney(r.caseFee)}</p>
                      <p className="text-xs text-white/50">Remaining {formatMoney(r.amountDue ?? 0)} (after {formatMoney(r.aggregatorPaid)} aggregator fee deducted)</p>
                      <p className="text-xs text-white/50">{ESCROW_LABEL[r.escrowStatus]}</p>
                    </>
                  ) : (
                    <span className="text-white/40">—</span>
                  )}
                </td>
                <td className={td}>{r.outcome ? <StatusPill status={r.outcome === "granted" ? "bail granted" : "bail rejected"} /> : <span className="text-white/40">—</span>}</td>
                <td className={td}>
                  <Link href={`/admin/case-progress/${r.enquiryId}/`} className="btn-outline !px-3 !py-1 text-xs">Open</Link>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td className={`${td} text-white/50`} colSpan={8}>No cases yet. They appear here once a client pays the aggregator fee.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
