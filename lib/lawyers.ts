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
  fee: number;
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
