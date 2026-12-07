import type { Metadata } from "next";
import CommissionSimulator from "./CommissionSimulator";
import AppCTA from "@/components/AppCTA";
import { MIN_COMMISSION } from "@/lib/commission";
import { getLawyers } from "@/lib/api";

export const metadata: Metadata = { title: "Join as a lawyer" };

export const dynamic = "force-dynamic";

export default async function ForLawyers() {
  // Only what the simulator needs: no names or contact details leave the server.
  const lawyers = (await getLawyers()).map((l) => ({
    city: l.city, practiceAreas: l.practiceAreas, commission: l.commission, rating: l.rating, experience: l.experience,
  }));
  return (
    <>
      <section className="page-hero border-b border-white/10">
        <div className="grid-floor opacity-60" aria-hidden />
        <div className="container-x grid gap-10 py-20 md:grid-cols-2">
          <div>
            <p className="eyebrow text-white/60">For lawyers</p>
            <h1 className="mt-4 font-display text-5xl leading-tight sm:text-6xl">Paid cases, delivered to you.</h1>
            <p className="mt-6 text-lg text-white/70">
              Clients in your city tell us about their case and budget, and our team assigns them a well-reviewed lawyer whose fee fits. You
              keep everything except an aggregator service charge starting at {MIN_COMMISSION}%. Want more cases? Choose a higher
              aggregator service charge and move up the rankings.
            </p>
          </div>
          <ul className="grid gap-px self-end border border-black bg-black/30 sm:grid-cols-2">
            {[
              ["₹0", "Listing fee"],
              [`${MIN_COMMISSION}%`, "Min. aggregator service charge"],
              ["1:1", "One lawyer assigned per case"],
              ["48h", "Verification time"],
            ].map(([v, k]) => (
              <li key={k} className="bg-black/80 p-6">
                <p className="font-display text-4xl">{v}</p>
                <p className="mt-1 text-xs uppercase tracking-widest text-white/60">{k}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="container-x reveal pt-20">
        <p className="eyebrow">How you get cases</p>
        <h2 className="mt-3 font-display text-4xl font-bold">From a client&apos;s request to your phone</h2>
        <ol className="grid-lines mt-10 grid gap-px sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["01", "Client asks for help", "They choose the area of law, their city and court, and pay a consultation fee."],
            ["02", "We call and set a budget", "Our team understands the case and agrees a budget range with the client."],
            ["03", "We assign a lawyer", "From lawyers in that city and area of law whose fee fits the budget, guided by client reviews."],
            ["04", "The client calls you", "Once the client pays the aggregator fee, they see your mobile number and call you directly."],
          ].map(([n, t, d]) => (
            <li key={n} className="bg-black p-6">
              <p className="font-mono text-xs text-white/40">{n}</p>
              <p className="mt-3 font-display text-xl font-bold">{t}</p>
              <p className="mt-2 text-sm text-white/60">{d}</p>
            </li>
          ))}
        </ol>
        <div className="card mt-6 p-6">
          <p className="eyebrow">What you need to join</p>
          <ul className="mt-4 grid gap-3 text-sm text-white/70 sm:grid-cols-2 lg:grid-cols-4">
            <li>✓ A mobile number (shared only with the client assigned to you, after they pay)</li>
            <li>✓ Your Bar Council enrolment number</li>
            <li>✓ The city you practise in and your areas of law</li>
            <li>✓ Your case fee and aggregator service charge</li>
          </ul>
        </div>
      </section>
      <section className="container-x reveal py-20">
        <p className="eyebrow">Aggregator service charge simulator</p>
        <h2 className="mt-3 font-display text-4xl font-bold">See where you would rank</h2>
        <p className="mt-3 max-w-2xl text-white/60">
          Try different aggregator service charge rates and see your payout, visibility and position among lawyers in your city
          and practice area. You set your real rate after signing up in the app.
        </p>
        <div className="mt-10">
          <CommissionSimulator lawyers={lawyers} />
        </div>
      </section>
      <section className="container-x reveal">
        <AppCTA
          title="Join GetMeBail from the app"
          text="Sign up, get verified, set your fee and aggregator service charge, and accept paid cases, all in the GetMeBail app for Android and iPhone."
        />
      </section>
    </>
  );
}
