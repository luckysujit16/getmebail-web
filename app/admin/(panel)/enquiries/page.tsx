import { CALL_TIMES, ENQUIRY_STATUSES, listEnquiriesAdmin } from "@/lib/enquiries";
import { formatMoney } from "@/lib/commission";
import { pageParam } from "@/lib/pagination";
import { changeEnquiryStatus, removeEnquiry } from "../../actions";
import DeleteButton from "../DeleteButton";
import { PageTitle, Pagination, StatusPill, td, th } from "../ui";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ status?: string; page?: string }> };

/** Case requests from clients in the app. Call the client, then move the request along. */
export default async function AdminEnquiries({ searchParams }: Props) {
  const sp = await searchParams;
  const status = sp.status ?? "";
  const data = await listEnquiriesAdmin(status, pageParam(sp.page));
  const returnTo = `/admin/enquiries/?${new URLSearchParams({ status, page: String(data.page) }).toString()}`;
  return (
    <>
      <PageTitle title="Case requests" />
      <p className="-mt-4 mb-6 text-sm text-white/60">Clients who told us about their case in the app. Call the ones who have paid the consultation fee, then update the status.</p>
      <form className="mb-6 flex flex-wrap gap-3">
        <select name="status" defaultValue={status} className="input !w-52">
          <option value="">All statuses</option>
          {ENQUIRY_STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace("_", " ")}</option>
          ))}
        </select>
        <button className="btn-outline">Filter</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="border-b border-white/10">
            <tr>
              <th className={th}>Request</th>
              <th className={th}>Client</th>
              <th className={th}>Area of law</th>
              <th className={th}>City</th>
              <th className={th}>Court</th>
              <th className={th}>Consultation fee</th>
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
                <td className={td}><StatusPill status={e.status} /></td>
                <td className={td}>
                  <form action={changeEnquiryStatus} className="flex gap-2">
                    <input type="hidden" name="id" value={e.id} />
                    <input type="hidden" name="returnTo" value={returnTo} />
                    <select name="status" defaultValue={e.status} className="input !w-40 !py-1.5 text-xs">
                      {ENQUIRY_STATUSES.map((s) => (
                        <option key={s} value={s}>{s.replace("_", " ")}</option>
                      ))}
                    </select>
                    <button className="btn-outline !px-3 !py-1 text-xs">Update</button>
                  </form>
                </td>
                <td className={td}>
                  <DeleteButton
                    action={removeEnquiry}
                    fields={{ id: String(e.id), returnTo }}
                    title={`Delete request #${e.id}?`}
                    message={`${e.practiceArea} case from ${e.clientName || "this client"} in ${e.city}. This can't be undone.`}
                  />
                </td>
              </tr>
            ))}
            {data.rows.length === 0 && (
              <tr><td className={`${td} text-white/50`} colSpan={9}>No case requests yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination data={data} basePath="/admin/enquiries/" query={{ status }} />
    </>
  );
}
