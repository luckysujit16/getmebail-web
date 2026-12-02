import Link from "next/link";
import { CLIENT_STATUSES, listClients } from "@/lib/adminData";
import { pageParam } from "@/lib/pagination";
import { changeClientStatus } from "../../actions";
import { PageTitle, Pagination, StatusPill, td, th } from "../ui";

type Props = { searchParams: Promise<{ q?: string; status?: string; page?: string }> };

export default async function AdminClients({ searchParams }: Props) {
  const sp = await searchParams;
  const q = sp.q ?? "";
  const status = sp.status ?? "";
  const data = await listClients(q, pageParam(sp.page), status);
  const clients = data.rows;
  const returnTo = `/admin/clients/?${new URLSearchParams({ q, status, page: String(data.page) }).toString()}`;
  return (
    <>
      <PageTitle title="Clients">
        <Link href="/admin/clients/new/" className="btn-primary">+ Add client</Link>
      </PageTitle>
      <form className="mb-6 flex flex-wrap gap-3">
        <input name="q" defaultValue={q} placeholder="Search name, phone, email, city" className="input !w-72" />
        <select name="status" defaultValue={status} className="input !w-44">
          <option value="">All statuses</option>
          {CLIENT_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <button className="btn-outline">Filter</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-white/10">
            <tr>
              <th className={th}>Name</th>
              <th className={th}>Mobile</th>
              <th className={th}>Email</th>
              <th className={th}>City</th>
              <th className={th}>Cases</th>
              <th className={th}>Joined</th>
              <th className={th}>Status</th>
              <th className={th}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {clients.map((c) => (
              <tr key={c.id}>
                <td className={td}>
                  <Link href={`/admin/clients/${c.id}/`} className="font-semibold hover:underline">{c.name}</Link>
                </td>
                <td className={td}>{c.phone}</td>
                <td className={td}>{c.email || <span className="text-white/30">—</span>}</td>
                <td className={td}>{c.city || <span className="text-white/30">—</span>}</td>
                <td className={td}>{c.cases}</td>
                <td className={td}>{new Date(c.createdAt).toLocaleDateString("en-IN")}</td>
                <td className={td}><StatusPill status={c.status} /></td>
                <td className={td}>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/admin/clients/${c.id}/`} className="btn-outline !px-3 !py-1 text-xs">Edit</Link>
                    <form action={changeClientStatus}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="name" value={c.name} />
                      <input type="hidden" name="status" value={c.status === "active" ? "suspended" : "active"} />
                      <input type="hidden" name="returnTo" value={returnTo} />
                      {c.status === "active" ? (
                        <button className="btn-outline !px-3 !py-1 text-xs">Suspend</button>
                      ) : (
                        <button className="btn-primary !px-3 !py-1 text-xs">Reactivate</button>
                      )}
                    </form>
                  </div>
                </td>
              </tr>
            ))}
            {clients.length === 0 && (
              <tr>
                <td className={`${td} text-white/50`} colSpan={8}>
                  No clients found. Clients will be added automatically once they sign up in the app; you can also add one here.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination data={data} basePath="/admin/clients/" query={{ q, status }} />
      <p className="mt-4 text-xs text-white/40">Suspended clients stay in the database with their cases. Once app login is added, they won&apos;t be able to sign in.</p>
    </>
  );
}
