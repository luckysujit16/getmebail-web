import type { Metadata } from "next";
import PhoneMockup from "@/components/PhoneMockup";
import StoreButtons from "@/components/StoreButtons";
import Particles from "@/components/Particles";
import RequestedLawyer from "./RequestedLawyer";
import { MIN_COMMISSION } from "@/lib/commission";
import { getLawyerById } from "@/lib/api";

export const metadata: Metadata = { title: "Get the app" };

const CLIENT = [
  ["Request a lawyer", "Describe your case and send it to the lawyer you choose."],
  ["Pay once, securely", "Pay the one-time case fee. It is held until your lawyer accepts."],
  ["Track your case", "Messages, documents and status updates in one place."],
];
const LAWYER = [
  ["Get verified", "Sign up, upload your bar enrollment and go live in about 48 hours."],
  ["Choose your aggregator service charge", `Start at ${MIN_COMMISSION}%. Share more to rank higher and receive more cases.`],
  ["Accept paid cases", "Every request is already paid. Get payouts to your bank account."],
];

export default async function GetTheApp({ searchParams }: { searchParams: Promise<{ lawyer?: string }> }) {
  const { lawyer: lawyerId } = await searchParams;
  const lawyer = lawyerId ? await getLawyerById(lawyerId) : undefined;
  return (
    <>
      <section className="relative -mt-16 overflow-hidden pt-16">
        <div className="grid-floor" aria-hidden />
        <Particles count={36} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-black to-transparent" aria-hidden />
        <div className="container-x relative grid items-center gap-14 py-16 md:py-24 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <span className="chip"><span className="pulse-dot" /> Android &amp; iOS</span>
            <h1 className="mt-6 font-display text-5xl font-bold leading-[1.02] tracking-tight sm:text-6xl">
              Your lawyer,
              <br />
              <span className="text-gradient">in your pocket.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-white/60">
              Accounts, case requests, payments and payouts all live in the GetMeBail app. Clients and lawyers sign in
              there, so the website stays simple and nobody needs a password here.
            </p>
            <RequestedLawyer lawyer={lawyer} />
            <StoreButtons className="mt-10" />
          </div>
          <PhoneMockup />
        </div>
      </section>

      <section className="container-x reveal grid gap-6 py-16 md:grid-cols-2">
        <FeatureList eyebrow="For clients" title="Get legal help from your phone" items={CLIENT} />
        <FeatureList eyebrow="For lawyers" title="Run your practice on the go" items={LAWYER} strong />
      </section>
    </>
  );
}

function FeatureList({ eyebrow, title, items, strong }: { eyebrow: string; title: string; items: string[][]; strong?: boolean }) {
  return (
    <div className={strong ? "glass-strong p-8 sm:p-10" : "card p-8 sm:p-10"}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-3 font-display text-3xl font-bold">{title}</h2>
      <ul className="mt-8 space-y-6">
        {items.map(([t, d], i) => (
          <li key={t} className="flex gap-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/30 bg-white/5 font-mono text-xs">
              {String(i + 1).padStart(2, "0")}
            </span>
            <div>
              <h3 className="font-semibold">{t}</h3>
              <p className="mt-1 text-sm text-white/60">{d}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
