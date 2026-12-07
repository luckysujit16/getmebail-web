"use client";

import { Fragment, useMemo, useState } from "react";
import {
  MAX_COMMISSION,
  MIN_COMMISSION,
  TIERS,
  estimatedMonthlyCases,
  formatMoney,
  rankScore,
  rankScore100,
  splitFee,
  tierFor,
  visibilityMultiplier,
} from "@/lib/commission";
import { PRACTICE_AREAS, type Lawyer } from "@/lib/lawyers";

export type Peer = Pick<Lawyer, "city" | "practiceAreas" | "commission" | "rating" | "experience">;

/** Lets a lawyer see how their aggregator service charge choice affects payout and ranking. No account needed. */
/** The simulator highlights the top 5: the first lawyers our team sees when assigning a case. */
const SHOWN_PER_REQUEST = 5;

export default function CommissionSimulator({ lawyers }: { lawyers: Peer[] }) {
  const cities = useMemo(() => [...new Set(lawyers.map((l) => l.city))].sort(), [lawyers]);
  const [city, setCity] = useState<string>(() => (cities.includes("Pune") ? "Pune" : cities[0] ?? ""));
  const [area, setArea] = useState<string>("Family Law");
  const [fee, setFee] = useState(20000);
  const [rating, setRating] = useState(4.6);
  const [experience, setExperience] = useState(8);
  const [c, setC] = useState(MIN_COMMISSION);

  const split = splitFee(fee, c);
  const tier = tierFor(c);
  const mult = visibilityMultiplier(c);

  const ranking = useMemo(() => {
    // Clients are matched with lawyers in their own city, so you only compete with lawyers there.
    const peers = lawyers.filter((l) => l.city === city && l.practiceAreas.includes(area)).map((l, i) => ({
      id: String(i),
      name: "Another lawyer",
      commission: l.commission,
      rating: l.rating,
      experience: l.experience,
      you: false,
    }));
    const me = { id: "you", name: "You", commission: c, rating, experience, you: true };
    return [...peers, me].sort((a, b) => rankScore(b) - rankScore(a));
  }, [lawyers, city, area, c, rating, experience]);
  const position = ranking.findIndex((r) => r.you) + 1;
  const inTop = position <= SHOWN_PER_REQUEST;
  // Keep the list short: the top 5, then the lawyers just around you.
  const rows = ranking
    .map((r, i) => ({ ...r, rank: i + 1 }))
    .filter((r) => r.rank <= SHOWN_PER_REQUEST || Math.abs(r.rank - position) <= 1);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="card p-6 sm:p-8">
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="sim-city">City you practise in</label>
            <select id="sim-city" className="input" value={city} onChange={(e) => setCity(e.target.value)}>
              {cities.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="sim-area">Practice area</label>
            <select id="sim-area" className="input" value={area} onChange={(e) => setArea(e.target.value)}>
              {PRACTICE_AREAS.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="sim-fee">Your case fee (₹)</label>
            <input id="sim-fee" type="number" min={1000} step={500} className="input" value={fee} onChange={(e) => setFee(Math.max(0, Number(e.target.value) || 0))} />
          </div>
          <div>
            <label className="label" htmlFor="sim-rating">Your rating: ★ {rating.toFixed(1)}</label>
            <input id="sim-rating" type="range" min={3.5} max={5} step={0.1} value={rating} onChange={(e) => setRating(Number(e.target.value))} className="w-full" />
          </div>
          <div>
            <label className="label" htmlFor="sim-exp">Experience: {experience} yrs</label>
            <input id="sim-exp" type="range" min={0} max={30} value={experience} onChange={(e) => setExperience(Number(e.target.value))} className="w-full" />
          </div>
        </div>

        <div className="mt-8 border-t border-white/10 pt-8">
          <div className="flex items-baseline justify-between">
            <label htmlFor="sim-c" className="label">Aggregator service charge you share</label>
            <span className="font-display text-4xl font-bold">{c}%</span>
          </div>
          <input id="sim-c" type="range" min={MIN_COMMISSION} max={MAX_COMMISSION} value={c} onChange={(e) => setC(Number(e.target.value))} className="w-full" />
          <div className="relative mt-2 h-5 font-mono text-[10px] uppercase tracking-widest text-white/40">
            {TIERS.map((t) => (
              <span key={t.name} className="absolute" style={{ left: `${((t.min - MIN_COMMISSION) / (MAX_COMMISSION - MIN_COMMISSION)) * 100}%` }}>
                {t.name}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <p className="label">Visibility vs. {MIN_COMMISSION}% minimum</p>
          <div className="h-3 w-full overflow-hidden rounded-full border border-white/15 bg-white/5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-neutral-500 to-white shadow-[0_0_16px_rgba(255,255,255,0.6)] transition-all"
              style={{ width: `${(mult / visibilityMultiplier(MAX_COMMISSION)) * 100}%` }}
            />
          </div>
          <p className="mt-2 text-sm text-white/70">
            <strong className="text-white">{tier.name}</strong> tier · shown about <strong className="text-white">{mult.toFixed(2)}×</strong> as often as a lawyer at the minimum rate.
          </p>
        </div>

        <dl className="grid-lines mt-8 grid grid-cols-2 gap-px sm:grid-cols-4">
          {[
            ["Client pays", formatMoney(split.fee)],
            ["You receive", formatMoney(split.lawyer)],
            ["Est. requests / mo", String(estimatedMonthlyCases(c))],
            ["Est. monthly", formatMoney(split.lawyer * estimatedMonthlyCases(c))],
          ].map(([k, v]) => (
            <div key={k} className="bg-black p-4">
              <dt className="font-mono text-[10px] uppercase tracking-widest text-white/40">{k}</dt>
              <dd className="mt-1 font-display text-xl font-bold">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-white/40">Estimates are illustrative.</p>
      </div>

      <div className="card self-start p-6">
        <p className="eyebrow">Your rank · {area} · {city}</p>
        <p className="mt-2 font-display text-4xl font-bold">
          #{position}
          <span className="text-lg text-white/40"> of {ranking.length}</span>
        </p>
        <p className="mt-1 text-sm text-white/70">
          Ranking score <strong className="text-white">{rankScore100({ commission: c, rating, experience })}</strong>/100
        </p>
        <p className={`mt-2 text-sm ${inTop ? "text-white" : "text-white/60"}`}>
          {inTop
            ? `You're in the top ${SHOWN_PER_REQUEST}: our team sees you among the first lawyers when assigning a case here whose budget fits your fee.`
            : `Our team picks lawyers from a list sorted by ranking score. Raise your aggregator service charge to move up.`}
        </p>
        <ol className="mt-5 space-y-1">
          {rows.map((r, i) => (
            <Fragment key={r.id}>
            {i > 0 && r.rank - rows[i - 1].rank > 1 && (
              <li aria-hidden className="px-3 py-1 font-mono text-xs text-white/30">· · ·</li>
            )}
            <li
              className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                r.you ? "bg-white text-black shadow-[0_0_24px_rgba(255,255,255,0.35)]" : "text-white/80"
              }`}
            >
              <span className="flex items-center gap-3">
                <span className="w-8 font-mono text-xs">#{r.rank}</span>
                <span className="truncate">{r.you ? "You" : r.name}</span>
              </span>
              <span className={`font-mono text-[11px] ${r.you ? "text-black/60" : "text-white/40"}`}>
                {r.commission}% · ★{r.rating.toFixed(1)} · {rankScore100(r)}
              </span>
            </li>
            {r.rank === SHOWN_PER_REQUEST && ranking.length > SHOWN_PER_REQUEST && (
              <li aria-hidden className="mt-2 border-t border-dashed border-white/20 pt-2 font-mono text-[10px] uppercase tracking-widest text-white/40">
                Top 5 on our team’s list
              </li>
            )}
            </Fragment>
          ))}
        </ol>
        <p className="mt-4 text-xs text-white/40">
          Each row: aggregator service charge · client rating · ranking score. A higher aggregator service charge raises your
          ranking score; your ★ rating comes only from client reviews.
        </p>
      </div>
    </div>
  );
}
