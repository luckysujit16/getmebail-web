import Link from "next/link";
import { getLawyerRow } from "@/lib/adminData";
import { pageParam } from "@/lib/pagination";
import { listReviewsAdmin, REVIEW_STATUSES } from "@/lib/reviews";
import { changeReviewStatus } from "../../actions";
import ActionForm, { SubmitButton } from "../../_state/ActionForm";
import LiveFilters from "../LiveFilters";
import { PageTitle, Pagination, StatusPill, td, th } from "../ui";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ status?: string; lawyer?: string; page?: string }> };

const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

/** Client reviews of lawyers. The admin can hide abusive ones but can't change the stars. */
export default async function AdminReviews({ searchParams }: Props) {
  const sp = await searchParams;
  const status = sp.status ?? "";
  const lawyer = sp.lawyer ?? "";
  const [data, lawyerRow] = await Promise.all([listReviewsAdmin(status, lawyer, pageParam(sp.page)), lawyer ? getLawyerRow(lawyer) : null]);
  // Opened from a lawyer's page: Dashboard › Lawyers › <name> › Reviews
  const crumbs = lawyerRow
    ? [
        { label: "Lawyers", href: "/admin/lawyers/" },
        { label: lawyerRow.name, href: `/admin/lawyers/${encodeURIComponent(lawyerRow.id)}/` },
      ]
    : [];
  return (
    <>
      <PageTitle title="Reviews" crumbs={crumbs} />
      <p className="-mt-4 mb-6 text-sm text-white/60">
        Clients rate the lawyers they unlocked for a case request. A lawyer&apos;s star rating is the average of their visible
        reviews. Hide a review only if it&apos;s abusive or fake; its stars then stop counting.
      </p>
      <div className="flex flex-wrap items-start gap-3">
        <LiveFilters selects={[{ name: "status", label: "Status", className: "!w-52", options: [["", "All reviews"], ...REVIEW_STATUSES.map((s) => [s, s] as [string, string])] }]} />
        {lawyer && (
          <Link href="/admin/reviews/" className="btn-outline">
            Show all lawyers
          </Link>
        )}
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[980px] text-sm">
          <thead className="border-b border-white/10">
            <tr>
              <th className={th}>Lawyer</th>
              <th className={th}>Stars</th>
              <th className={th}>Comment</th>
              <th className={th}>Client</th>
              <th className={th}>Request</th>
              <th className={th}>Status</th>
              <th className={th}></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {data.rows.map((r) => (
              <tr key={r.id}>
                <td className={td}>
                  <Link href={`/admin/lawyers/${r.lawyerId}/`} className="font-semibold underline-offset-2 hover:underline">
                    {r.lawyerName}
                  </Link>
                </td>
                <td className={`${td} whitespace-nowrap text-base tracking-wider`} aria-label={`${r.stars} out of 5`}>{stars(r.stars)}</td>
                <td className={`${td} max-w-sm text-white/80`}>{r.comment || <span className="text-white/30">No comment</span>}</td>
                <td className={td}>
                  <p>{r.clientName || "—"}</p>
                  {r.clientPhone && <p className="text-xs text-white/50">{r.clientPhone}</p>}
                </td>
                <td className={td}>
                  <p className="font-mono text-xs text-white/60">#{r.enquiryId}</p>
                  <p className="text-xs text-white/40">{new Date(r.createdAt).toLocaleDateString("en-IN", { dateStyle: "medium" })}</p>
                </td>
                <td className={td}><StatusPill status={r.status} /></td>
                <td className={td}>
                  <ActionForm action={changeReviewStatus}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="status" value={r.status === "visible" ? "hidden" : "visible"} />
                    {r.status === "visible" ? (
                      <SubmitButton className="btn-outline !px-3 !py-1 text-xs">Hide</SubmitButton>
                    ) : (
                      <SubmitButton className="btn-primary !px-3 !py-1 text-xs">Show</SubmitButton>
                    )}
                  </ActionForm>
                </td>
              </tr>
            ))}
            {data.rows.length === 0 && (
              <tr><td className={`${td} text-white/50`} colSpan={7}>No reviews yet. Clients can review lawyers after unlocking them in the app.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination data={data} basePath="/admin/reviews/" query={{ status, lawyer }} />
    </>
  );
}
