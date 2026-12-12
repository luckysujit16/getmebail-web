import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { flowForAdmin, lawyerResults, OUTCOME_LABEL } from "@/lib/caseflow/flow";
import { formatMoney } from "@/lib/commission";
import { changeEscrow } from "../../../actions";
import ActionForm, { SubmitButton } from "../../../_state/ActionForm";
import { PageTitle, StatusPill } from "../../ui";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }) : "—");

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-6 py-1.5 text-sm">
      <span className="text-white/50">{k}</span>
      <span className="text-right">{children}</span>
    </div>
  );
}

export default async function CaseProgressDetail({ params }: Props) {
  const { id } = await params;
  const h = await headers();
  const origin = process.env.PUBLIC_URL?.replace(/\/$/, "") || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const f = await flowForAdmin(Number(id), origin);
  if (!f) notFound();
  const results = (await lawyerResults(f.lawyer.id)).get(f.lawyer.id) ?? { wins: 0, losses: 0 };
  const file = (l: { url: string; name: string } | null) =>
    l ? <a href={l.url} target="_blank" className="underline underline-offset-4">{l.name}</a> : <span className="text-white/40">—</span>;

  return (
    <>
      <PageTitle title={`Case #${f.enquiryId}`} crumbs={[{ label: "Case progress", href: "/admin/case-progress/" }]}>
        <StatusPill status={f.stage === "closed" ? "closed" : f.stage} />
      </PageTitle>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-display text-lg font-bold">Case</h2>
          <Row k="Handled">{f.mode === "getmebail" ? "Through GetMeBail" : "Direct with lawyer"}</Row>
          <Row k="Area of law">{f.practiceArea}</Row>
          <Row k="Court">{[f.court, f.courtName, f.city].filter(Boolean).join(" · ")}</Row>
          <Row k="Client">{f.client.name} {f.client.phone && <a href={`tel:${f.client.phone}`} className="ml-2 text-xs underline">{f.client.phone}</a>}</Row>
          <Row k="Lawyer">
            <Link href={`/admin/lawyers/${f.lawyer.id}/`} className="hover:underline">{f.lawyer.name}</Link>
            <span className="ml-2 text-xs text-white/50">wins {results.wins} · losses {results.losses} (internal)</span>
          </Row>
          {f.outcome && <Row k="Result">{OUTCOME_LABEL[f.outcome]} · {when(f.closedAt)}</Row>}
        </section>

        {f.mode === "getmebail" && (
          <section className="card p-5">
            <h2 className="mb-3 font-display text-lg font-bold">Case fee (escrow)</h2>
            <Row k="Case fee">{f.payment.caseFee != null ? formatMoney(f.payment.caseFee) : "Set when the lawyer adds the hearing date"}</Row>
            <Row k="Aggregator fee deducted (1×)">{formatMoney(f.payment.aggregatorPaid)}</Row>
            <Row k="Remaining paid into escrow">{f.payment.amountDue != null ? formatMoney(f.payment.amountDue) : "—"}</Row>
            <Row k="Lawyer receives">{f.payment.lawyerPayout != null ? formatMoney(f.payment.lawyerPayout) : "—"}</Row>
            <Row k="Status">{f.payment.escrowLabel}</Row>
            <Row k="Paid by client">{when(f.payment.paidAt)}</Row>
            {(f.payment.escrowStatus === "release_due" || f.payment.escrowStatus === "held") && (
              <div className="mt-4 flex flex-wrap gap-2">
                {f.payment.escrowStatus === "release_due" && (
                  <ActionForm action={changeEscrow}>
                    <input type="hidden" name="id" value={f.enquiryId} />
                    <input type="hidden" name="to" value="released" />
                    <SubmitButton className="btn-primary !px-4 !py-2 text-sm">Release {formatMoney(f.payment.lawyerPayout ?? 0)} to lawyer</SubmitButton>
                  </ActionForm>
                )}
                <ActionForm action={changeEscrow}>
                  <input type="hidden" name="id" value={f.enquiryId} />
                  <input type="hidden" name="to" value="refunded" />
                  <SubmitButton className="btn-outline !px-4 !py-2 text-sm">Refund {formatMoney(f.payment.amountDue ?? 0)} to client</SubmitButton>
                </ActionForm>
              </div>
            )}
            <p className="mt-3 text-xs text-white/40">Payments are simulated until Razorpay is connected. Releasing records the payout; send the money from your bank.</p>
          </section>
        )}

        {f.mode === "getmebail" && (
          <section className="card p-5">
            <h2 className="mb-3 font-display text-lg font-bold">Vakalatnama</h2>
            <Row k="Status">{f.vakalatnama.status.replace("_", " ")}</Row>
            <Row k="Sent">{when(f.vakalatnama.sentAt)}</Row>
            <Row k="Signed">{f.vakalatnama.signedAt ? `${when(f.vakalatnama.signedAt)} · ${f.vakalatnama.signerName}` : "—"}</Row>
            <Row k="eSign provider">{f.vakalatnama.provider ?? "—"}</Row>
            <Row k="Document">{file(f.vakalatnama.signedFile ?? f.vakalatnama.file)}</Row>
          </section>
        )}

        {f.mode === "getmebail" && (
          <section className="card p-5">
            <h2 className="mb-3 font-display text-lg font-bold">Application drafts</h2>
            {f.drafts.length === 0 && <p className="text-sm text-white/50">None uploaded yet.</p>}
            {f.drafts.map((d) => (
              <div key={d.id} className="border-b border-white/5 py-2 text-sm last:border-0">
                <div className="flex justify-between gap-4">
                  <span>v{d.version} · {file(d.file)}</span>
                  <StatusPill status={d.status} />
                </div>
                {d.note && <p className="mt-1 text-xs text-white/50">Lawyer: {d.note}</p>}
                {d.clientComment && <p className="mt-1 text-xs text-white/70">Client: {d.clientComment}</p>}
              </div>
            ))}
          </section>
        )}

        <section className="card p-5">
          <h2 className="mb-3 font-display text-lg font-bold">Dates</h2>
          {f.dates.length === 0 && <p className="text-sm text-white/50">No dates yet.</p>}
          {f.dates.map((d) => (
            <div key={d.id} className="border-b border-white/5 py-2 text-sm last:border-0">
              <div className="flex justify-between gap-4">
                <span>{d.kind === "filing" ? "Filing" : "Hearing"} · {d.label}</span>
                <span className="text-xs text-white/60">
                  {d.outcome ? OUTCOME_LABEL[d.outcome] : d.status === "not_done" ? "Not done" : d.status}
                </span>
              </div>
              {(d.reasonLabel || d.reasonText) && <p className="mt-1 text-xs text-white/50">Reason: {d.reason === "other" ? d.reasonText : d.reasonLabel}{d.reason !== "other" && d.reasonText ? ` (${d.reasonText})` : ""}</p>}
            </div>
          ))}
        </section>

        <section className="card p-5">
          <h2 className="mb-3 font-display text-lg font-bold">Timeline</h2>
          <ol className="space-y-2 text-sm">
            {f.events.map((e, i) => (
              <li key={i} className="flex gap-3">
                <span className="w-36 shrink-0 text-xs text-white/40">{when(e.createdAt)}</span>
                <span><span className="font-mono text-[10px] uppercase tracking-widest text-white/40">{e.actor}</span> {e.text}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
