import type { Metadata } from "next";
import Link from "next/link";
import { MIN_COMMISSION, TIERS } from "@/lib/commission";

export const metadata: Metadata = { title: "How it works" };

const CLIENT_STEPS = [
  ["Describe your case", "In the GetMeBail app, choose the area of law and write a short summary. Your details are only shared with the lawyer you pick."],
  ["Pick a lawyer", "Every lawyer lists a fixed one-time case fee, rating, experience and languages. Compare and choose."],
  ["Pay one time", "Pay the case fee to GetMeBail. The money is held safely by the platform until the lawyer accepts."],
  ["Work together", "Your lawyer contacts you through the platform. Track status in the GetMeBail app until the case is closed."],
];

const LAWYER_STEPS = [
  ["Apply and verify", "Sign up in the app and submit your bar enrollment and ID. We verify every lawyer before they are listed."],
  ["Set your fee and service charge", `Set a fixed case fee and choose your aggregator service charge: ${MIN_COMMISSION}% minimum, more for higher placement.`],
  ["Receive paid cases", "Clients reach you only through GetMeBail and pay upfront, so every request is a serious one."],
  ["Get paid", "When you accept a case, the fee minus aggregator service charge is released to your bank account."],
];

export default function HowItWorks() {
  return (
    <>
      <section className="page-hero border-b border-white/10">
        <div className="container-x py-20">
          <p className="eyebrow">How it works</p>
          <h1 className="mt-4 max-w-3xl font-display text-5xl leading-tight sm:text-6xl">
            Every client and every lawyer meet through one platform.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-white/70">
            Clients don&apos;t chase phone numbers and lawyers don&apos;t chase payments. GetMeBail sits in the middle:
            clients pay a single case fee, lawyers receive it minus a transparent aggregator service charge.
          </p>
        </div>
      </section>

      <section className="container-x grid gap-16 py-20 lg:grid-cols-2">
        <StepList eyebrow="For clients" title="Get legal help in four steps" steps={CLIENT_STEPS} />
        <StepList eyebrow="For lawyers" title="Grow your practice in four steps" steps={LAWYER_STEPS} dark />
      </section>

      <section className="relative overflow-hidden border-y border-white/10 py-20">
        <div className="grid-floor opacity-50" aria-hidden />
        <div className="container-x">
          <p className="eyebrow text-white/60">The money flow</p>
          <h2 className="mt-3 font-display text-4xl">Where your fee goes</h2>
          <div className="mt-12 grid items-center gap-4 text-center md:grid-cols-5">
            <FlowBox title="Client" text="Pays one fixed case fee" />
            <Arrow />
            <FlowBox title="GetMeBail" text={`Holds payment, keeps ${MIN_COMMISSION}% as aggregator service charge`} />
            <Arrow />
            <FlowBox title="Lawyer" text="Receives the rest on case acceptance" />
          </div>
        </div>
      </section>

      <section className="container-x py-20">
        <p className="eyebrow">Ranking</p>
        <h2 className="mt-3 font-display text-4xl">Higher aggregator service charge, more cases received</h2>
        <p className="mt-4 max-w-2xl text-white/70">
          Lawyers choose their own aggregator service charge rate above the {MIN_COMMISSION}% minimum. A higher rate moves them up in
          search results and recommendations. Ratings and experience still count, so quality is never ignored.
        </p>
        <div className="mt-10 grid gap-px grid-lines sm:grid-cols-2 lg:grid-cols-4">
          {TIERS.map((t, i) => (
            <div key={t.name} className={`p-6 ${i >= 2 ? "bg-gradient-to-b from-white/[0.12] to-black" : "bg-black"}`}>
              <p className="text-xs uppercase tracking-widest opacity-60">{t.min}%{i < TIERS.length - 1 ? `–${TIERS[i + 1].min - 1}%` : "+"}</p>
              <p className="mt-2 font-display text-2xl">{t.name}</p>
              <p className="mt-2 text-sm opacity-75">{t.description}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/pricing/" className="btn-primary">Open the calculator</Link>
          <Link href="/get-the-app/" className="btn-outline">Get the app</Link>
        </div>
      </section>
    </>
  );
}

function StepList({ eyebrow, title, steps, dark }: { eyebrow: string; title: string; steps: string[][]; dark?: boolean }) {
  return (
    <div className={dark ? "glass-strong p-8 sm:p-10" : "card p-8 sm:p-10"}>
      <p className={`eyebrow ${""}`}>{eyebrow}</p>
      <h2 className="mt-3 font-display text-3xl">{title}</h2>
      <ol className="mt-8 space-y-8">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-5">
            <span
              className={`grid h-10 w-10 shrink-0 place-items-center border font-display ${
                "rounded-lg border-white/30 bg-white/5"
              }`}
            >
              {i + 1}
            </span>
            <div>
              <h3 className="font-semibold">{t}</h3>
              <p className={`mt-1 text-sm ${"text-white/70"}`}>{d}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function FlowBox({ title, text }: { title: string; text: string }) {
  return (
    <div className="border border-black p-6">
      <p className="font-display text-2xl">{title}</p>
      <p className="mt-2 text-sm text-white/70">{text}</p>
    </div>
  );
}

function Arrow() {
  return <div className="text-3xl md:rotate-0 rotate-90" aria-hidden>→</div>;
}
