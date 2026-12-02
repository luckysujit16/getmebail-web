import { CASE_STATUSES, listCasesAdmin } from "@/lib/adminData";
import { formatMoney } from "@/lib/commission";
import { changeCaseStatus } from "../../actions";
import { pageParam } from "@/lib/pagination";
import { PageTitle, Pagination, StatusPill, td, th } from "../ui";

type Props = { searchParams: Promise<{ status?: string; page?: string }> };

export default async function AdminCases({ searchParams }: Props) {
  const sp = await searchParams;
  const status = sp.status ?? "";
  const data = await listCasesAdmin(status, pageParam(sp.page));
  const cases = data.rows;
  const returnTo = `/admin/cases/?${new URLSearchParams({ status, page: String(data.page) }).toString()}`;
  return (
    <>
      <PageTitle title="Cases" />
      <form className="mb-6 flex flex-wrap gap-3">
        <select name="status" defaultValue={status} className="input !w-52">
          <option value="">All statuses</option>
          {CASE_STATUSES.map((s) => (
            <option key={s} value={s}>{s.replace("_", " ")}</option>
          ))}
        </select>
        <button className="btn-outline">Filter</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="border-b border-white/10">
            <tr>
              <th className={th}>Case</th>
              <th className={th}>Lawyer</th>
              <th className={th}>Client</th>
              <th className={th}>Fee</th>
              <th className={th}>Aggregator service charge</th>
              <th className={th}>Lawyer gets</th>
              <th className={th}>Status</th>
              <th className={th}>Change status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {cases.map((k) => (
              <tr key={k.caseNo}>
                <td className={td}>
                  <p className="font-semibold">{k.title}</p>
                  <p className="font-mono text-xs text-white/40">{k.caseNo} · {new Date(k.createdAt).toLocaleDateString("en-IN")}</p>
                </td>
                <td className={td}>{k.lawyerName}</td>
                <td className={td}>{k.clientName || <span className="text-white/30">Not linked yet</span>}</td>
                <td className={td}>{formatMoney(k.fee)}</td>
                <td className={td}>
                  {formatMoney(k.serviceChargeAmount)} <span className="text-xs text-white/50">({k.serviceChargePct}%)</span>
                </td>
                <td className={td}>{formatMoney(k.lawyerPayout)}</td>
                <td className={td}><StatusPill status={k.status} /></td>
                <td className={td}>
                  <form action={changeCaseStatus} className="flex gap-2">
                    <input type="hidden" name="caseNo" value={k.caseNo} />
                    <input type="hidden" name="returnTo" value={returnTo} />
                    <select name="status" defaultValue={k.status} className="input !w-40 !py-1.5 text-xs">
                      {CASE_STATUSES.map((s) => (
                        <option key={s} value={s}>{s.replace("_", " ")}</option>
                      ))}
                    </select>
                    <button className="btn-outline !px-3 !py-1 text-xs">Update</button>
                  </form>
                </td>
              </tr>
            ))}
            {cases.length === 0 && (
              <tr><td className={`${td} text-white/50`} colSpan={8}>No cases found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination data={data} basePath="/admin/cases/" query={{ status }} />
    </>
  );
}
