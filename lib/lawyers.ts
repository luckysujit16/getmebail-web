import { rankScore } from "./commission";

// Lawyer data comes from MySQL through the GetMeBail API (see lib/api.ts and the backend folder).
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
  /** Default one-time case fee, used for any area of law without its own fee in areaFees. */
  fee: number;
  /** Case fee per area of law, e.g. { "Family Law": 25000 }. Missing areas use `fee`. */
  areaFees: Record<string, number>;
  commission: number;
  languages: string[];
  bio: string;
  education: string;
  responseTime: string;
};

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

/** Parses the area_fees JSON column. Keeps only positive whole-rupee fees. */
export function parseAreaFees(v: unknown): Record<string, number> {
  let o: unknown = v;
  if (typeof v === "string") {
    try { o = JSON.parse(v); } catch { o = null; }
  }
  const out: Record<string, number> = {};
  if (o && typeof o === "object" && !Array.isArray(o)) {
    for (const [k, n] of Object.entries(o as Record<string, unknown>)) {
      const fee = Math.round(Number(n));
      if (fee > 0) out[k] = fee;
    }
  }
  return out;
}

/** The lawyer's case fee for one area of law: its own fee if set, otherwise the default fee. */
export function feeForArea(l: { fee: number; areaFees?: Record<string, number> }, area?: string | null): number {
  return (area && l.areaFees?.[area]) || l.fee;
}

/** Lowest case fee across the areas the lawyer practises ("from ₹X"). */
export function minFee(l: { fee: number; areaFees?: Record<string, number>; practiceAreas: string[] }): number {
  return l.practiceAreas.length ? Math.min(...l.practiceAreas.map((a) => feeForArea(l, a))) : l.fee;
}

export function rankedLawyers(list: Lawyer[]): Lawyer[] {
  return [...list].sort((a, b) => rankScore(b) - rankScore(a));
}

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
