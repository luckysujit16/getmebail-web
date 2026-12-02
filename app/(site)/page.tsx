import Link from "next/link";
import HeroVisual from "@/components/HeroVisual";
import LawyerCard from "@/components/LawyerCard";
import Particles from "@/components/Particles";
import AppCTA from "@/components/AppCTA";
import { getLawyers } from "@/lib/api";
import { PRACTICE_AREAS } from "@/lib/lawyers";
import { MIN_COMMISSION, formatMoney, splitFee } from "@/lib/commission";

export const dynamic = "force-dynamic";

export default async function Home() {
  const lawyers = await getLawyers(); // already ranked by the API
  const top = lawyers.slice(0, 3);
  const example = splitFee(20000, MIN_COMMISSION);

  return (
    <>
      {/* Hero */}
      <section className="relative -mt-16 overflow-hidden pt-16">
        <div className="grid-floor" aria-hidden />
        <Particles count={46} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-black to-transparent" aria-hidden />
        <div className="container-x relative grid items-center gap-12 py-16 md:py-24 lg:grid-cols-2">
          <div>
            <span className="chip">
              <span className="pulse-dot" /> Legal marketplace · Live
            </span>
            <h1 className="mt-6 font-display text-5xl font-bold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Legal help that
              <br />
              <span className="text-gradient">runs on one fee</span>
              <br />& one platform.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-white/60">
              GetMeBail connects you with verified lawyers. Pay a single upfront fee per case. No hourly surprises,
              no back-channel deals. Lawyers get paid through us.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              {["Verified", "Fixed fee", "Escrow", "Ranked", "Transparent"].map((t) => (
                <span key={t} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-white/70">
                  {t}
                </span>
              ))}
            </div>
            <div className="mt-10 flex flex-wrap gap-3">
              <Link href="/get-the-app/" className="btn-primary">Get the app →</Link>
              <Link href="/lawyers/" className="btn-outline">Browse lawyers</Link>
            </div>
          </div>
          <HeroVisual />
        </div>

        {/* stats strip */}
        <div className="container-x relative pb-20">
          <dl className="grid-lines grid grid-cols-2 gap-px md:grid-cols-4">
            {[
              [String(lawyers.length), "Verified lawyers"],
              ["12k+", "Cases matched"],
              ["4.8★", "Average rating"],
              [`${MIN_COMMISSION}%`, "Min. aggregator service charge"],
            ].map(([v, k]) => (
              <div key={k} className="bg-black/80 p-6 backdrop-blur">
                <dd className="font-display text-3xl font-bold sm:text-4xl">{v}</dd>
                <dt className="mt-1 font-mono text-[11px] uppercase tracking-widest text-white/50">{k}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 01 Statement */}
      <section className="container-x reveal py-24">
        <SectionLabel n="01" label="The idea" />
        <div className="mt-8 grid gap-10 lg:grid-cols-[1.4fr_1fr] lg:items-center">
          <h2 className="font-display text-4xl font-bold leading-tight sm:text-5xl">
            Legal help should be <span className="text-gradient">clear</span>, not a guessing game.
          </h2>
          <div className="card border-l-2 border-l-white p-6 text-white/70">
            No hidden hourly meter. No direct side deals. Every client and lawyer meets through GetMeBail, every fee is
            shown upfront, and every payout follows the same rules.
          </div>
        </div>
      </section>

      {/* 02 Steps */}
      <section className="container-x reveal pb-24">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <SectionLabel n="02" label="How it works" />
            <h2 className="mt-4 font-display text-4xl font-bold sm:text-5xl">Three steps. Zero middlemen.</h2>
          </div>
          <Link href="/how-it-works/" className="btn-outline">Full details</Link>
        </div>
        <ol className="mt-12 grid gap-5 md:grid-cols-3">
          {[
            ["01", "Describe your case", "Tell us what happened and which area of law it falls under. It takes two minutes."],
            ["02", "Choose a lawyer", "Compare verified lawyers by rating, experience and fixed case fee. Pick the one you trust."],
            ["03", "Pay once, get started", "Pay the case fee to GetMeBail. Your lawyer accepts and gets paid through us."],
          ].map(([n, t, d]) => (
            <li key={n} className="card card-glow p-8">
              <span className="section-num">{n}</span>
              <h3 className="mt-6 font-display text-xl font-semibold">{t}</h3>
              <p className="mt-2 text-sm text-white/60">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* 03 Fee split */}
      <section className="container-x reveal pb-24">
        <div className="glass-strong relative overflow-hidden p-8 sm:p-12">
          <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
          <div className="relative grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <SectionLabel n="03" label="Fee engine" />
              <h2 className="mt-4 font-display text-4xl font-bold">Where every rupee goes</h2>
              <p className="mt-4 text-white/60">
                Aggregator service charge starts at {MIN_COMMISSION}%. Lawyers can choose to share more and get placed higher, so
                clients see the most committed lawyers first.
              </p>
              <Link href="/pricing/" className="btn-outline mt-8">Open the calculator →</Link>
            </div>
            <div className="card p-6">
              <p className="eyebrow">Client pays once</p>
              <p className="mt-2 font-display text-5xl font-bold">{formatMoney(example.fee)}</p>
              <div className="mt-8 h-3 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-neutral-400 to-white shadow-[0_0_16px_rgba(255,255,255,0.7)]"
                  style={{ width: `${100 - example.commission}%` }}
                />
              </div>
              <div className="mt-4 flex justify-between font-mono text-xs">
                <span>LAWYER {formatMoney(example.lawyer)}</span>
                <span className="text-white/50">PLATFORM {example.commission}%</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 04 Top lawyers */}
      <section className="container-x reveal pb-24">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <SectionLabel n="04" label="Top ranked" />
            <h2 className="mt-4 font-display text-4xl font-bold sm:text-5xl">Featured this week</h2>
          </div>
          <Link href="/lawyers/" className="btn-outline">See all lawyers</Link>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {top.map((l, i) => (
            <LawyerCard key={l.id} lawyer={l} rank={i + 1} />
          ))}
        </div>
      </section>

      {/* 05 Practice areas */}
      <section className="container-x reveal pb-24">
        <SectionLabel n="05" label="Practice areas" />
        <h2 className="mt-4 font-display text-4xl font-bold sm:text-5xl">Whatever the matter, we have a lawyer for it.</h2>
        <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {PRACTICE_AREAS.map((a) => (
            <Link
              key={a}
              href={`/lawyers/?area=${encodeURIComponent(a)}`}
              className="card card-glow group flex items-center justify-between p-5 text-sm font-medium"
            >
              {a}
              <span className="text-white/30 transition-transform group-hover:translate-x-1 group-hover:text-white">→</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Two audiences */}
      <section className="container-x reveal grid gap-6 md:grid-cols-2">
        <div className="card p-10">
          <p className="eyebrow">For clients</p>
          <h3 className="mt-3 font-display text-3xl font-bold">Know the price before you start.</h3>
          <ul className="mt-6 space-y-3 text-sm text-white/70">
            {["One fixed fee per case, paid once", "Only verified, bar-registered lawyers", "Payment held by the platform until accepted", "Track every case in the mobile app"].map((t) => (
              <li key={t} className="flex gap-3"><span className="text-white">◆</span>{t}</li>
            ))}
          </ul>
          <Link href="/lawyers/" className="btn-primary mt-8">Browse lawyers</Link>
        </div>
        <div className="glass-strong p-10">
          <p className="eyebrow">For lawyers</p>
          <h3 className="mt-3 font-display text-3xl font-bold">Get clients. Get paid. Choose your reach.</h3>
          <ul className="mt-6 space-y-3 text-sm text-white/70">
            {["Clients come to you already paid", `Aggregator service charge from just ${MIN_COMMISSION}% per case`, "Choose a higher aggregator service charge to rank higher", "Payouts straight to your bank account"].map((t) => (
              <li key={t} className="flex gap-3"><span className="text-white">◆</span>{t}</li>
            ))}
          </ul>
          <Link href="/for-lawyers/" className="btn-outline mt-8">For lawyers</Link>
        </div>
      </section>

      <section className="container-x reveal pt-24">
        <AppCTA title="Get GetMeBail on your phone" text="Clients request lawyers and pay case fees in the app. Lawyers sign up, set their aggregator service charge and accept paid cases there too." />
      </section>
    </>
  );
}

function SectionLabel({ n, label }: { n: string; label: string }) {
  return (
    <div className="flex items-center gap-4">
      <span className="section-num !text-4xl">{n}</span>
      <span className="eyebrow">{label}</span>
      <span className="h-px w-16 bg-gradient-to-r from-white/40 to-transparent" />
    </div>
  );
}
