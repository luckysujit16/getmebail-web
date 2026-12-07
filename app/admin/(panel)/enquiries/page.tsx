import Link from "next/link";
import { CALL_TIMES, ENQUIRY_STATUSES, HANDLING, listEnquiriesAdmin } from "@/lib/enquiries";
import { formatMoney } from "@/lib/commission";
import { pageParam } from "@/lib/pagination";
import { changeEnquiryStatus, removeEnquiry, saveEnquiryBudget } from "../../actions";
import DeleteButton from "../DeleteButton";
import ActionForm, { SubmitButton } from "../../_state/ActionForm";
import LiveFilters from "../LiveFilters";
import { PageTitle, Pagination, StatusPill, td, th } from "../ui";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ status?: string; page?: string }> };

/** Case requests from clients in the app. Call the client, then move the request along. */
export default async function AdminEnquiries({ searchParams }: Props) {
  const sp = await searchParams;
  const status = sp.status ?? "";
  const data = await listEnquiriesAdmin(status, pageParam(sp.page));
  return (
    <>
      <PageTitle title="Case requests" />
      <p className="-mt-4 mb-6 text-sm text-white/60">Clients who told us about their case in the app. Call the ones who have paid the consultation fee and mark them contacted, save their budget, then assign a lawyer.</p>
      <LiveFilters selects={[{ name: "status", label: "Status", className: "!w-52", options: [["", "All statuses"], ...ENQUIRY_STATUSES.map((s) => [s, s.replace("_", " ")] as [string, string])] }]} />
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[1400px] text-sm">
          <thead className="border-b border-white/10">
            <tr>
              <th className={th}>Request</th>
              <th className={th}>Client</th>
              <th className={th}>Area of law</th>
              <th className={th}>City</th>
              <th className={th}>Court</th>
              <th className={th}>Consultation fee</th>
              <th className={th}>Client budget</th>
              <th className={th}>Lawyer and aggregator fee</th>
              <th className={th}>Status</th>
              <th className={th}>Change status</th>
              <th className={th}></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {data.rows.map((e) => (
              <tr key={e.id}>
                <td className={td}>
                  <p className="font-mono text-xs text-white/60">#{e.id}</p>
                  <p className="text-xs text-white/40">{new Date(e.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
                </td>
                <td className={td}>
                  <p className="font-semibold">{e.clientName || "—"}</p>
                  {e.clientPhone && <a href={`tel:${e.clientPhone}`} className="block text-xs underline">{e.clientPhone}</a>}
                  {e.clientEmail && <p className="text-xs text-white/50">{e.clientEmail}</p>}
                  {e.callTime && <p className="mt-1 text-xs font-semibold">Call: {CALL_TIMES[e.callTime]}</p>}
                </td>
                <td className={td}>{e.practiceArea}</td>
                <td className={td}>{e.city}</td>
                <td className={td}>
                  {e.court}
                  {e.courtName && <p className="text-xs text-white/50">{e.courtName}</p>}
                  {e.details && <p className="mt-1 max-w-xs text-xs text-white/50">{e.details}</p>}
                </td>
                <td className={td}>
                  {e.fee > 0 ? formatMoney(e.fee) : "Free"}
                  <div className="mt-1"><StatusPill status={e.paymentStatus === "paid" ? "paid" : "unpaid"} /></div>
                </td>
                <td className={td}>
                  <ActionForm action={saveEnquiryBudget} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="id" value={e.id} />
                    <label className="text-[10px] uppercase tracking-widest text-white/40">
                      Budget ₹
                      <input name="budget" type="number" min={1} step={1} defaultValue={e.budget ?? ""} className="input mt-1 !w-24 !px-2 !py-1.5 text-xs" />
                    </label>
                    <label className="text-[10px] uppercase tracking-widest text-white/40">
                      ± Range ₹
                      <input name="range" type="number" min={0} step={1} defaultValue={e.budgetRange ?? ""} className="input mt-1 !w-24 !px-2 !py-1.5 text-xs" />
                    </label>
                    <SubmitButton className="btn-outline !px-3 !py-1 text-xs">Save</SubmitButton>
                  </ActionForm>
                  {e.budget != null && (
                    <p className="mt-2 text-xs font-semibold">
                      {formatMoney(e.budgetMin!)} – {formatMoney(e.budgetMax!)}
                    </p>
                  )}
                </td>
                <td className={td}>
                  {e.lawyerId ? (
                    <div className="space-y-1 text-xs">
                      <Link href={`/admin/lawyers/${e.lawyerId}/`} className="text-sm font-semibold hover:underline">{e.lawyerName}</Link>
                      {e.lawyerPhone && <p className="text-white/50">{e.lawyerPhone}</p>}
                      <p className="text-white/60">
                        Fee {formatMoney(e.aggregatorFee ?? 0)} (1×) · {formatMoney((e.aggregatorFee ?? 0) * 2)} (2×)
                      </p>
                      {e.aggregatorPaymentStatus === "paid" ? (
                        <p>
                          <StatusPill status="paid" /> {formatMoney(e.aggregatorPaid ?? 0)}
                          {e.handling && <span className="block mt-1 text-white/70">{HANDLING[e.handling].label}</span>}
                        </p>
                      ) : (
                        <p className="text-white/50">Waiting for the client to pay</p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-white/40">{e.paymentStatus === "paid" ? "Not assigned yet" : "Consultation fee unpaid"}</p>
                  )}
                  {e.paymentStatus === "paid" && e.aggregatorPaymentStatus !== "paid" && (
                    <Link href={`/admin/enquiries/${e.id}/assign/`} className={`${e.lawyerId ? "btn-outline" : "btn-primary"} mt-2 !px-3 !py-1 text-xs`}>
                      {e.lawyerId ? "Change lawyer" : "Assign lawyer"}
                    </Link>
                  )}
                </td>
                <td className={td}><StatusPill status={e.status} /></td>
                <td className={td}>
                  <ActionForm action={changeEnquiryStatus} className="flex gap-2">
                    <input type="hidden" name="id" value={e.id} />
                    <select name="status" defaultValue={e.status} className="input !w-40 !py-1.5 text-xs">
                      {ENQUIRY_STATUSES.filter((s) => s !== "lawyer_assigned" || e.lawyerId).map((s) => (
                        <option key={s} value={s}>{s.replace("_", " ")}</option>
                      ))}
                    </select>
                    <SubmitButton className="btn-outline !px-3 !py-1 text-xs">Update</SubmitButton>
                  </ActionForm>
                </td>
                <td className={td}>
                  <DeleteButton
                    action={removeEnquiry}
                    fields={{ id: String(e.id) }}
                    title={`Delete request #${e.id}?`}
                    message={`${e.practiceArea} case from ${e.clientName || "this client"} in ${e.city}. This can't be undone.`}
                  />
                </td>
              </tr>
            ))}
            {data.rows.length === 0 && (
              <tr><td className={`${td} text-white/50`} colSpan={11}>No case requests yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination data={data} basePath="/admin/enquiries/" query={{ status }} />
    </>
  );
}
