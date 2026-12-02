import type { Metadata } from "next";
import { Suspense } from "react";
import LawyerDirectory from "./LawyerDirectory";
import { getLawyers } from "@/lib/api";

export const metadata: Metadata = { title: "Find a lawyer" };

export const dynamic = "force-dynamic";

export default async function LawyersPage() {
  const lawyers = await getLawyers();
  return (
    <>
      <section className="page-hero border-b border-white/10">
        <div className="container-x py-16">
          <p className="eyebrow">Directory</p>
          <h1 className="mt-4 font-display text-5xl sm:text-6xl">Find a lawyer</h1>
          <p className="mt-4 max-w-2xl text-white/70">
            Every lawyer is verified and lists a fixed, one-time case fee. Results are ranked by our recommendation
            score, which favours lawyers with a higher aggregator service charge boost, then rating and experience.
          </p>
        </div>
      </section>
      <Suspense fallback={<div className="container-x py-16">Loading…</div>}>
        <LawyerDirectory lawyers={lawyers} />
      </Suspense>
    </>
  );
}
