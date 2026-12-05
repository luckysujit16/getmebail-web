export const MIN_COMMISSION = 5;
export const MAX_COMMISSION = 30;

export type Tier = {
  name: string;
  min: number;
  description: string;
};

export const TIERS: Tier[] = [
  { name: "Standard", min: 5, description: "Listed in search results at the base position." },
  { name: "Boosted", min: 10, description: "Ranked above Standard lawyers and shown in more searches." },
  { name: "Featured", min: 15, description: "Featured badge plus priority placement in your practice areas." },
  { name: "Premier", min: 20, description: "Top placement, homepage spotlight and first look at new cases." },
];

export function clampCommission(c: number): number {
  if (Number.isNaN(c)) return MIN_COMMISSION;
  return Math.min(MAX_COMMISSION, Math.max(MIN_COMMISSION, c));
}

export function tierFor(commission: number): Tier {
  const c = clampCommission(commission);
  return [...TIERS].reverse().find((t) => c >= t.min) ?? TIERS[0];
}

/** How many times more visible a lawyer is versus someone at the 5% minimum. */
export function visibilityMultiplier(commission: number): number {
  const c = clampCommission(commission);
  return Math.round((1 + (c - MIN_COMMISSION) * 0.12) * 100) / 100;
}

/** Ranking score: commission boost weighs most, rating and experience break ties. */
export function rankScore(l: { commission: number; rating: number; experience: number }): number {
  const c = clampCommission(l.commission);
  return (c - MIN_COMMISSION) * 4 + l.rating * 6 + Math.min(l.experience, 25) * 0.2;
}

const MAX_RANK_SCORE = rankScore({ commission: MAX_COMMISSION, rating: 5, experience: 25 });

/** Ranking score out of 100, shown to lawyers. Rises with the aggregator service charge; rating and experience add to it. */
export function rankScore100(l: { commission: number; rating: number; experience: number }): number {
  return Math.round((rankScore(l) / MAX_RANK_SCORE) * 100);
}

export function splitFee(fee: number, commission: number) {
  const c = clampCommission(commission);
  const platform = Math.round(fee * c) / 100;
  const lawyer = Math.round((fee - platform) * 100) / 100;
  return { fee, commission: c, platform, lawyer };
}

/** Rough estimate of monthly case requests, for the commission simulator. */
export function estimatedMonthlyCases(commission: number, baseline = 4): number {
  return Math.round(baseline * visibilityMultiplier(commission));
}

export function formatMoney(n: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
}
