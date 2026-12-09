// Lawyer data now comes from the API (backend folder, MySQL). This file holds shared types and helpers.
export type Lawyer = {
  id: string;
  name: string;
  title: string;
  city: string;
  practiceAreas: string[];
  experience: number;
  rating: number;
  reviews: number;
  casesHandled: number;
  /** Default case fee, used for any area of law without its own fee. */
  fee: number;
  /** Case fee per area of law, e.g. { "Family Law": 25000 }. Missing areas use `fee`. */
  areaFees?: Record<string, number>;
  /** Aggregator service charge the lawyer shares, in percent (5% minimum). */
  serviceCharge: number;
  languages: string[];
  bio: string;
  education: string;
  responseTime: string;
};

type Fees = { fee: number; areaFees?: Record<string, number>; practiceAreas: string[] };

/** The lawyer's case fee for one area of law: its own fee if set, otherwise the default fee. */
export function feeForArea(l: Omit<Fees, "practiceAreas">, area?: string | null): number {
  return (area && l.areaFees?.[area]) || l.fee;
}

/** Lowest and highest case fee across the lawyer's areas of law. */
export function feeRange(l: Fees): { min: number; max: number } {
  const fees = l.practiceAreas.length ? l.practiceAreas.map((a) => feeForArea(l, a)) : [l.fee];
  return { min: Math.min(...fees), max: Math.max(...fees) };
}

export const PRACTICE_AREAS = [
  "Family Law",
  "Criminal Defense",
  "Property & Real Estate",
  "Corporate",
  "Employment",
  "Consumer Rights",
  "Intellectual Property",
  "Tax",
  "Immigration",
  "Civil Litigation",
] as const;

export function initials(name: string): string {
  return name
    .replace(/[^A-Za-z ]/g, "")
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
