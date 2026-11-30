"use client";

import { useState } from "react";
import {
  MAX_COMMISSION,
  MIN_COMMISSION,
  estimatedMonthlyCases,
  formatMoney,
  splitFee,
  tierFor,
  visibilityMultiplier,
} from "@/lib/commission";

export default function FeeCalculator() {
  const [fee, setFee] = useState(25000);
  const [commission, setCommission] = useState(10);
  const s = splitFee(fee, commission);
  const tier = tierFor(commission);
  const cases = estimatedMonthlyCases(commission);
  const baseCases = estimatedMonthlyCases(MIN_COMMISSION);

  return (
    <div className="card grid overflow-hidden md:grid-cols-2">
      <div className="space-y-8 p-6 sm:p-8">
        <div>
          <label className="label" htmlFor="fee">Case fee charged to client</label>
          <div className="flex items-center overflow-hidden rounded-lg border border-white/15 bg-white/[0.04]">
            <span className="border-r border-white/15 px-3 py-2.5 text-sm text-white/60">₹</span>
            <input
              id="fee"
              type="number"
              min={1000}
              step={500}
              value={fee}
              onChange={(e) => setFee(Math.max(0, Number(e.target.value) || 0))}
              className="w-full bg-transparent px-3 py-2.5 text-sm outline-none"
            />
          </div>
          <input type="range" min={5000} max={200000} step={1000} value={fee} onChange={(e) => setFee(Number(e.target.value))} className="mt-3 w-full" aria-label="Case fee slider" />
        </div>

        <div>
          <div className="flex items-baseline justify-between">
            <label className="label" htmlFor="commission">Aggregator service charge</label>
            <span className="font-display text-3xl font-bold">{commission}%</span>
          </div>
          <input id="commission" type="range" min={MIN_COMMISSION} max={MAX_COMMISSION} step={1} value={commission} onChange={(e) => setCommission(Number(e.target.value))} className="w-full" />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-white/40">
            <span>{MIN_COMMISSION}% MIN</span>
            <span>{MAX_COMMISSION}%</span>
          </div>
        </div>

        <div className="rounded-xl border border-white/15 bg-white/[0.03] p-4">
          <p className="eyebrow">Visibility tier</p>
          <p className="mt-1 font-display text-2xl font-bold">{tier.name}</p>
          <p className="mt-1 text-sm text-white/60">{tier.description}</p>
        </div>
      </div>

      <div className="relative flex flex-col justify-between border-t border-white/10 bg-gradient-to-br from-white/[0.10] to-transparent p-6 sm:p-8 md:border-l md:border-t-0">
        <div className="space-y-4">
          <Row label="Client pays (one time)" value={formatMoney(s.fee)} />
          <Row label={`Aggregator service charge (${s.commission}%)`} value={`− ${formatMoney(s.platform)}`} muted />
          <div className="border-t border-white/15 pt-4">
            <Row label="Lawyer receives" value={formatMoney(s.lawyer)} big />
          </div>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-4 border-t border-white/15 pt-6">
          <Stat k="Visibility" v={`${visibilityMultiplier(commission).toFixed(2)}×`} sub="vs. 5% listing" />
          <Stat k="Est. case requests" v={`${cases}/mo`} sub={`vs. ${baseCases}/mo at 5%`} />
          <div className="col-span-2">
            <Stat
              k="Est. monthly earnings"
              v={formatMoney(s.lawyer * cases)}
              sub={`vs. ${formatMoney(splitFee(fee, MIN_COMMISSION).lawyer * baseCases)} at 5%. Estimates are illustrative.`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, muted, big }: { label: string; value: string; muted?: boolean; big?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className={`text-sm ${muted ? "text-white/50" : "text-white/80"}`}>{label}</span>
      <span className={`${big ? "font-display text-4xl font-bold drop-shadow-[0_0_18px_rgba(255,255,255,0.45)]" : "text-lg"} ${muted ? "text-white/50" : ""}`}>{value}</span>
    </div>
  );
}

function Stat({ k, v, sub }: { k: string; v: string; sub: string }) {
  return (
    <div>
      <p className="font-mono text-[10px] uppercase tracking-widest text-white/50">{k}</p>
      <p className="font-display text-3xl font-bold">{v}</p>
      <p className="text-xs text-white/50">{sub}</p>
    </div>
  );
}
