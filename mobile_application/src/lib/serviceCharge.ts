// Aggregator service charge rules (same as the website and the API).
export const MIN_SERVICE_CHARGE = 5;
export const MAX_SERVICE_CHARGE = 30;

export type Tier = { name: string; min: number; description: string };

export const TIERS: Tier[] = [
  { name: "Standard", min: 5, description: "Listed in search results at the base position." },
  { name: "Boosted", min: 10, description: "Ranked above Standard lawyers and shown in more searches." },
  { name: "Featured", min: 15, description: "Featured badge plus priority placement in your practice areas." },
  { name: "Premier", min: 20, description: "Top placement, homepage spotlight and first look at new cases." },
];

export function tierFor(serviceCharge: number): Tier {
  const c = Math.min(MAX_SERVICE_CHARGE, Math.max(MIN_SERVICE_CHARGE, serviceCharge || 0));
  return [...TIERS].reverse().find((t) => c >= t.min) ?? TIERS[0];
}

export function formatMoney(n: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}
