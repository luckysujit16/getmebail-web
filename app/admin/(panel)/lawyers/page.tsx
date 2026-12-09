import Link from "next/link";
import { LAWYER_STATUSES, listLawyersAdmin } from "@/lib/adminData";
import { formatMoney, tierFor } from "@/lib/commission";
import { feeForArea } from "@/lib/lawyers";
import { changeLawyerStatus } from "../../actions";
import { pageParam } from "@/lib/pagination";
import ActionForm, { SubmitButton } from "../../_state/ActionForm";
import LiveFilters from "../LiveFilters";
import { PageTitle, Pagination, StatusPill, td, th } from "../ui";

type Props = { searchParams: Promise<{ q?: string; status?: string; page?: string }> };

export default async function AdminLawyers({ searchParams }: Props) {
  const sp = await searchParams;
  const q = sp.q ?? "";
  const status = sp.status ?? "";
  const data = await listLawyersAdmin({ q, status, page: pageParam(sp.page) });
  const lawyers = data.rows;

  return (
    <>
      <PageTitle title="Lawyers">
        <Link href="/admin/lawyers/new/" className="btn-primary">+ Add lawyer</Link>
      </PageTitle>

      <LiveFilters
        search={{ placeholder: "Search name, city, phone, email" }}
        selects={[{ name: "status", label: "Status", options: [["", "All statuses"], ...LAWYER_STATUSES.map((s) => [s, s] as [string, string])] }]}
      />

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
                <td className={td}>
                  {(() => {
                    const fees = l.practiceAreas.map((a) => feeForArea(l, a));
                    const lo = fees.length ? Math.min(...fees) : l.fee;
                    const hi = fees.length ? Math.max(...fees) : l.fee;
                    return lo === hi ? formatMoney(lo) : `${formatMoney(lo)} – ${formatMoney(hi)}`;
                  })()}
                </td>
                <td className={td}>
                  {l.serviceCharge}% <span className="text-xs text-white/50">· {tierFor(l.serviceCharge).name}</span>
                </td>
                <td className={td}><StatusPill status={l.status} /></td>
                <td className={td}>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/admin/lawyers/${l.id}/`} className="btn-outline !px-3 !py-1 text-xs">Edit</Link>
                    {l.status !== "active" && (
                      <ActionForm action={changeLawyerStatus}>
                        <input type="hidden" name="id" value={l.id} />
                        <input type="hidden" name="name" value={l.name} />
                        <input type="hidden" name="status" value="active" />
                        <SubmitButton className="btn-primary !px-3 !py-1 text-xs">{l.status === "pending" ? "Approve" : "Reactivate"}</SubmitButton>
                      </ActionForm>
                    )}
                    {l.status === "active" && (
                      <ActionForm action={changeLawyerStatus}>
                        <input type="hidden" name="id" value={l.id} />
                        <input type="hidden" name="name" value={l.name} />
                        <input type="hidden" name="status" value="suspended" />
                        <SubmitButton className="btn-outline !px-3 !py-1 text-xs">Suspend</SubmitButton>
                      </ActionForm>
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
