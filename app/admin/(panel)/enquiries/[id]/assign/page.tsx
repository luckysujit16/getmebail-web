import Link from "next/link";
import { notFound } from "next/navigation";
import { formatMoney } from "@/lib/commission";
import { rankScore100 } from "@/lib/commission";
import { CALL_TIMES, candidateLawyers, getEnquiryAdmin, MIN_RATINGS } from "@/lib/enquiries";
import { assignLawyerToEnquiry } from "../../../../actions";
import ActionForm, { SubmitButton } from "../../../../_state/ActionForm";
import LiveFilters from "../../../LiveFilters";
import { PageTitle, StatusPill, td, th } from "../../../ui";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ budget?: string; rating?: string }> };

/**
 * Pick the lawyer for a case request. Lists every eligible lawyer: active, in the request's city and area of law,
 * within the client's budget (or any fee) and with at least the chosen client rating. Best ranking score first.
 */
export default async function AssignLawyer({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const e = await getEnquiryAdmin(Number(id));
  if (!e) notFound();
  const hasBudget = e.budget != null;
  const withinBudget = hasBudget && sp.budget !== "all";
  const minRating = (MIN_RATINGS as readonly number[]).includes(Number(sp.rating)) ? Number(sp.rating) : 0;
  const lawyers = await candidateLawyers(e, { withinBudget, minRating });
  const locked = e.aggregatorPaymentStatus === "paid";

  return (
    <>
      <PageTitle title={`Assign a lawyer to request #${e.id}`} crumbs={[{ label: "Case requests", href: "/admin/enquiries/" }]} />

      <section className="card mb-6 grid gap-4 p-6 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="eyebrow">Client</p>
          <p className="mt-1 font-semibold">{e.clientName || "—"}</p>
          {e.clientPhone && <a href={`tel:${e.clientPhone}`} className="text-xs underline">{e.clientPhone}</a>}
          {e.callTime && <p className="text-xs text-white/50">Call: {CALL_TIMES[e.callTime]}</p>}
        </div>
        <div>
          <p className="eyebrow">Case</p>
          <p className="mt-1 font-semibold">{e.practiceArea}</p>
          <p className="text-xs text-white/60">{e.city} · {e.courtName || e.court}</p>
          {e.details && <p className="mt-1 text-xs text-white/50">{e.details}</p>}
        </div>
        <div>
          <p className="eyebrow">Client budget</p>
          {hasBudget ? (
            <p className="mt-1 font-semibold">{formatMoney(e.budgetMin!)} – {formatMoney(e.budgetMax!)}</p>
          ) : (
            <p className="mt-1 text-white/60">
              Not set. <Link href="/admin/enquiries/" className="underline">Save it on Case requests</Link> to filter by budget.
            </p>
          )}
        </div>
        <div>
          <p className="eyebrow">Assigned</p>
          {e.lawyerId ? (
            <p className="mt-1 font-semibold">{e.lawyerName}</p>
          ) : (
            <p className="mt-1 text-white/60">No one yet</p>
          )}
          <div className="mt-1"><StatusPill status={e.status} /></div>
        </div>
      </section>

      {locked && (
        <p className="mb-6 rounded-xl border border-white/20 p-4 text-sm text-white/80">
          The client has already paid {formatMoney(e.aggregatorPaid ?? 0)} to see {e.lawyerName}, so the lawyer can&apos;t be changed.
        </p>
      )}
      {e.paymentStatus !== "paid" && (
        <p className="mb-6 rounded-xl border border-red-400/40 p-4 text-sm text-red-200">
          The client hasn&apos;t paid the consultation fee yet. You can assign a lawyer once they have.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="mb-6 text-sm text-white/60">
          {lawyers.length} eligible lawyer{lawyers.length === 1 ? "" : "s"} in {e.city}
          {e.practiceArea.startsWith("Other") ? "" : ` for ${e.practiceArea}`}
          {withinBudget ? ", within the budget" : ""}
          {minRating ? `, rated ★ ${minRating}+` : ""}. Best ranking score first (aggregator service charge, client reviews, experience).
        </p>
        <LiveFilters
          selects={[
            ...(hasBudget
              ? [{ name: "budget", label: "Budget", className: "!w-56", options: [["", "Within client budget"], ["all", "Any fee"]] as [string, string][] }]
              : []),
            {
              name: "rating",
              label: "Client reviews",
              className: "!w-48",
              options: [["", "Any rating"], ...MIN_RATINGS.map((r) => [String(r), `★ ${r} and up`] as [string, string])],
            },
          ]}
        />
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[1100px] text-sm">
          <thead className="border-b border-white/10">
            <tr>
              <th className={th}>Rank</th>
              <th className={th}>Lawyer</th>
              <th className={th}>Ranking score</th>
              <th className={th}>Client reviews</th>
              <th className={th}>Case fee</th>
              <th className={th}>Aggregator service charge</th>
              <th className={th}>Client pays</th>
              <th className={th}>Experience</th>
              <th className={th}></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {lawyers.map((l, i) => {
              const current = l.id === e.lawyerId;
              return (
                <tr key={l.id} className={current ? "bg-white/[0.06]" : undefined}>
                  <td className={`${td} font-mono text-xs text-white/60`}>#{i + 1}</td>
                  <td className={td}>
                    <Link href={`/admin/lawyers/${l.id}/`} className="font-semibold hover:underline">{l.name}</Link>
                    <p className="text-xs text-white/50">{l.title}</p>
                    {l.phone && <p className="text-xs text-white/50">{l.phone}</p>}
                  </td>
                  <td className={td}><span className="font-semibold">{rankScore100(l)}</span><span className="text-xs text-white/40">/100</span></td>
                  <td className={td}>
                    {l.reviews > 0 ? (
                      <Link href={`/admin/reviews/?lawyer=${encodeURIComponent(l.id)}`} className="hover:underline">
                        ★ {l.rating.toFixed(1)} <span className="text-xs text-white/50">({l.reviews})</span>
                      </Link>
                    ) : (
                      <span className="text-white/40">No reviews</span>
                    )}
                  </td>
                  <td className={td}>
                    {formatMoney(l.areaFee)}
                    {l.areaFee !== l.fee && <p className="text-xs text-white/40">for {e.practiceArea}</p>}
                    {!l.inBudget && <p className="text-xs text-red-300">Outside budget</p>}
                  </td>
                  <td className={td}>{l.commission}%</td>
                  <td className={td}>
                    <p>{formatMoney(l.aggregatorFee)} <span className="text-xs text-white/50">personally</span></p>
                    <p>{formatMoney(l.aggregatorFee * 2)} <span className="text-xs text-white/50">via GetMeBail</span></p>
                  </td>
                  <td className={td}>{l.experience} yrs</td>
                  <td className={td}>
                    {current ? (
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-black">Assigned</span>
                    ) : (
                      !locked &&
                      e.paymentStatus === "paid" && (
                        <ActionForm action={assignLawyerToEnquiry}>
                          <input type="hidden" name="id" value={e.id} />
                          <input type="hidden" name="lawyerId" value={l.id} />
                          <SubmitButton className={`${e.lawyerId ? "btn-outline" : "btn-primary"} !px-3 !py-1 text-xs`} savingLabel="Assigning…">
                            {e.lawyerId ? "Assign instead" : "Assign"}
                          </SubmitButton>
                        </ActionForm>
                      )
                    )}
                  </td>
                </tr>
              );
            })}
            {lawyers.length === 0 && (
              <tr>
                <td className={`${td} text-white/50`} colSpan={9}>
                  No eligible lawyers in {e.city} for this area of law with these filters. Try Any fee, a lower rating, or widen the budget range.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
