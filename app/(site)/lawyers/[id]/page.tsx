import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Avatar from "@/components/Avatar";
import TierBadge from "@/components/TierBadge";
import { getLawyerById } from "@/lib/api";
import { formatMoney } from "@/lib/commission";
import { publicReviews } from "@/lib/reviews";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const l = await getLawyerById(id);
  return { title: l ? `${l.name}, ${l.title}` : "Lawyer" };
}

export default async function LawyerProfile({ params }: Props) {
  const { id } = await params;
  const l = await getLawyerById(id);
  const reviews = l ? await publicReviews(l.id, 10) : [];
  if (!l) notFound();

  return (
    <>
      <section className="page-hero border-b border-white/10">
        <div className="container-x py-14">
          <Link href="/lawyers/" className="text-sm underline underline-offset-4">← All lawyers</Link>
          <div className="mt-8 flex flex-col gap-8 md:flex-row md:items-center">
            <Avatar name={l.name} size="lg" />
            <div className="flex-1">
              <TierBadge commission={l.commission} />
              <h1 className="mt-2 font-display text-5xl">{l.name}</h1>
              <p className="mt-2 text-white/60">
                {l.title} · {l.city} · {l.experience} years experience
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="container-x grid gap-10 py-14 lg:grid-cols-[1fr_360px]">
        <div className="space-y-12">
          <div>
            <h2 className="eyebrow">About</h2>
            <p className="mt-4 text-lg leading-relaxed">{l.bio}</p>
          </div>

          <dl className="grid grid-cols-2 gap-px grid-lines sm:grid-cols-4">
            {[
              ["Rating", l.reviews > 0 ? `★ ${l.rating.toFixed(1)}` : "New"],
              ["Reviews", String(l.reviews)],
              ["Cases handled", String(l.casesHandled)],
              ["Responds", l.responseTime],
            ].map(([k, v]) => (
              <div key={k} className="bg-black p-5">
                <dt className="text-[10px] uppercase tracking-widest text-white/50">{k}</dt>
                <dd className="mt-1 font-display text-xl">{v}</dd>
              </div>
            ))}
          </dl>

          <div className="grid gap-8 sm:grid-cols-2">
            <div>
              <h2 className="eyebrow">Practice areas</h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {l.practiceAreas.map((a) => (
                  <li key={a} className="border border-white/15 px-3 py-1 text-sm">{a}</li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="eyebrow">Languages</h2>
              <p className="mt-4 text-sm">{l.languages.join(", ")}</p>
            </div>
            <div className="sm:col-span-2">
              <h2 className="eyebrow">Education</h2>
              <p className="mt-4 text-sm">{l.education}</p>
            </div>
          </div>

          <div>
            <h2 className="eyebrow">Recent client reviews</h2>
            {reviews.length === 0 ? (
              <p className="mt-4 text-sm text-white/50">No reviews yet. Clients review lawyers after working with them through GetMeBail.</p>
            ) : (
              <div className="mt-4 divide-y divide-white/10 border-y border-white/15">
                {reviews.map((r) => (
                  <blockquote key={r.id} className="py-4">
                    {r.comment && <p className="text-sm">“{r.comment}”</p>}
                    <footer className="mt-1 text-xs text-white/50">
                      {"★".repeat(r.stars)}{"☆".repeat(5 - r.stars)} · {r.clientName} ·{" "}
                      {new Date(r.createdAt).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}
                    </footer>
                  </blockquote>
                ))}
              </div>
            )}
          </div>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-6 shadow-[0_0_50px_-10px_rgba(255,255,255,0.35)]">
            <p className="eyebrow">One-time case fee</p>
            <p className="mt-2 font-display text-5xl">{formatMoney(l.fee)}</p>
            <p className="mt-2 text-sm text-white/60">Paid once through GetMeBail. No hourly billing.</p>
            <ul className="mt-6 space-y-2 border-t border-white/15 pt-5 text-sm">
              <li>✓ Initial consultation included</li>
              <li>✓ Document review and drafting</li>
              <li>✓ Representation for this case</li>
              <li>✓ Payment protected until accepted</li>
            </ul>
            <Link href={`/get-the-app/?lawyer=${l.id}`} className="btn-primary mt-6 w-full">
              Request in the app
            </Link>
            <p className="mt-3 text-center text-xs text-white/50">
              Requests and payments are made in the GetMeBail app.
            </p>
          </div>
        </aside>
      </section>
    </>
  );
}
