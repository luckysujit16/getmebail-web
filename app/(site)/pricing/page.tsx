import type { Metadata } from "next";
import Link from "next/link";
import FeeCalculator from "@/components/FeeCalculator";
import { MIN_COMMISSION, TIERS, formatMoney, splitFee, visibilityMultiplier } from "@/lib/commission";

export const metadata: Metadata = { title: "Pricing & aggregator service charge" };

export default function Pricing() {
  const fee = 30000;
  return (
    <>
      <section className="page-hero border-b border-white/10">
        <div className="container-x py-20">
          <p className="eyebrow">Pricing</p>
          <h1 className="mt-4 max-w-3xl font-display text-5xl leading-tight sm:text-6xl">Simple for clients. Fair for lawyers.</h1>
          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <div className="card p-8">
              <p className="eyebrow">Clients</p>
              <p className="mt-4 font-display text-4xl">One fixed fee</p>
              <p className="mt-3 text-white/70">
                You pay the lawyer&apos;s listed case fee once, upfront, through GetMeBail. No sign-up charge, no hourly
                billing, no hidden platform fee on top.
              </p>
            </div>
            <div className="glass-strong p-8">
              <p className="eyebrow text-white/60">Lawyers</p>
              <p className="mt-4 font-display text-4xl">From {MIN_COMMISSION}% aggregator service charge</p>
              <p className="mt-3 text-white/70">
                No listing fee. We deduct an aggregator service charge from each paid case: {MIN_COMMISSION}% minimum. Choose a higher
                rate to rank higher and receive more case requests.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="container-x py-20">
        <p className="eyebrow">Calculator</p>
        <h2 className="mt-3 font-display text-4xl">See what you take home</h2>
        <p className="mt-3 max-w-2xl text-white/70">
          Move the sliders to see how the case fee is split and how your aggregator service charge choice changes your visibility.
        </p>
        <div className="mt-10">
          <FeeCalculator />
        </div>
      </section>

      <section className="container-x">
        <p className="eyebrow">Tiers</p>
        <h2 className="mt-3 font-display text-4xl">Aggregator service charge tiers on a {formatMoney(fee)} case</h2>
        <div className="mt-10 overflow-x-auto border border-white/15">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-white/15 bg-white/[0.06] text-white">
              <tr>
                {["Tier", "Aggregator service charge", "Platform keeps", "Lawyer receives", "Visibility", "Perks"].map((h) => (
                  <th key={h} className="px-5 py-3 text-xs font-semibold uppercase tracking-widest">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TIERS.map((t) => {
                const s = splitFee(fee, t.min);
                return (
                  <tr key={t.name} className="border-t border-white/15">
                    <td className="px-5 py-4 font-display text-lg">{t.name}</td>
                    <td className="px-5 py-4">{t.min}%</td>
                    <td className="px-5 py-4">{formatMoney(s.platform)}</td>
                    <td className="px-5 py-4 font-semibold">{formatMoney(s.lawyer)}</td>
                    <td className="px-5 py-4">{visibilityMultiplier(t.min).toFixed(2)}×</td>
                    <td className="px-5 py-4 text-white/70">{t.description}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="container-x py-20">
        <h2 className="font-display text-4xl">Questions</h2>
        <div className="mt-8 divide-y divide-white/10 border-y border-white/15">
          {[
            ["Is the client charged anything extra?", "No. The client pays exactly the case fee shown on the lawyer's profile. Aggregator service charge comes out of the lawyer's side."],
            ["When does the lawyer get paid?", "The payment is held by GetMeBail and released to the lawyer, minus aggregator service charge, once the lawyer accepts the case."],
            ["Can a lawyer change their aggregator service charge?", "Yes, any time from the GetMeBail app. The new rate applies to new cases and ranking updates right away."],
            ["Does a higher aggregator service charge guarantee the top spot?", "It is the biggest ranking factor, but rating and experience also count. A poorly rated lawyer cannot buy their way to the top."],
            ["Can clients contact lawyers directly?", "No. All contact and payment go through GetMeBail. This protects clients' money and lawyers' payouts."],
          ].map(([q, a]) => (
            <details key={q} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
                {q}
                <span className="ml-4 text-xl transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-3xl text-sm text-white/70">{a}</p>
            </details>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/for-lawyers/" className="btn-primary">Join as a lawyer</Link>
          <Link href="/get-the-app/" className="btn-outline">Get the app</Link>
        </div>
      </section>
    </>
  );
}
