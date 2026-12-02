import Link from "next/link";
import { LAWYER_STATUSES, listLawyersAdmin } from "@/lib/adminData";
import { formatMoney, tierFor } from "@/lib/commission";
import { changeLawyerStatus } from "../../actions";
import { pageParam } from "@/lib/pagination";
import { PageTitle, Pagination, StatusPill, td, th } from "../ui";

type Props = { searchParams: Promise<{ q?: string; status?: string; page?: string }> };

export default async function AdminLawyers({ searchParams }: Props) {
  const sp = await searchParams;
  const q = sp.q ?? "";
  const status = sp.status ?? "";
  const data = await listLawyersAdmin({ q, status, page: pageParam(sp.page) });
  const lawyers = data.rows;
  const returnTo = `/admin/lawyers/?${new URLSearchParams({ q, status, page: String(data.page) }).toString()}`;

  return (
    <>
      <PageTitle title="Lawyers">
        <Link href="/admin/lawyers/new/" className="btn-primary">+ Add lawyer</Link>
      </PageTitle>

      <form className="mb-6 flex flex-wrap gap-3">
        <input name="q" defaultValue={q} placeholder="Search name, city, phone, email" className="input !w-72" />
        <select name="status" defaultValue={status} className="input !w-44">
          <option value="">All statuses</option>
          {LAWYER_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <button className="btn-outline">Filter</button>
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-white/10">
            <tr>
              <th className={th}>Lawyer</th>
              <th className={th}>City</th>
              <th className={th}>Case fee</th>
              <th className={th}>Aggregator service charge</th>
              <th className={th}>Status</th>
              <th className={th}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {lawyers.map((l) => (
              <tr key={l.id}>
                <td className={td}>
                  <Link href={`/admin/lawyers/${l.id}/`} className="font-semibold hover:underline">{l.name}</Link>
                  <p className="text-xs text-white/50">{l.title}</p>
                  <p className="text-xs text-white/40">{[l.phone, l.email].filter(Boolean).join(" · ")}</p>
                </td>
                <td className={td}>{l.city}</td>
                <td className={td}>{formatMoney(l.fee)}</td>
                <td className={td}>
                  {l.serviceCharge}% <span className="text-xs text-white/50">· {tierFor(l.serviceCharge).name}</span>
                </td>
                <td className={td}><StatusPill status={l.status} /></td>
                <td className={td}>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/admin/lawyers/${l.id}/`} className="btn-outline !px-3 !py-1 text-xs">Edit</Link>
                    {l.status !== "active" && (
                      <form action={changeLawyerStatus}>
                        <input type="hidden" name="id" value={l.id} />
                        <input type="hidden" name="name" value={l.name} />
                        <input type="hidden" name="status" value="active" />
                        <input type="hidden" name="returnTo" value={returnTo} />
                        <button className="btn-primary !px-3 !py-1 text-xs">{l.status === "pending" ? "Approve" : "Reactivate"}</button>
                      </form>
                    )}
                    {l.status === "active" && (
                      <form action={changeLawyerStatus}>
                        <input type="hidden" name="id" value={l.id} />
                        <input type="hidden" name="name" value={l.name} />
                        <input type="hidden" name="status" value="suspended" />
                        <input type="hidden" name="returnTo" value={returnTo} />
                        <button className="btn-outline !px-3 !py-1 text-xs">Suspend</button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {lawyers.length === 0 && (
              <tr><td className={`${td} text-white/50`} colSpan={6}>No lawyers found.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination data={data} basePath="/admin/lawyers/" query={{ q, status }} />
      <p className="mt-4 text-xs text-white/40">Only active lawyers appear on the website and in the app. Suspended lawyers stay in the database with their cases.</p>
    </>
  );
}
