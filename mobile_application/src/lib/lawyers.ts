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
  fee: number;
  /** Aggregator service charge the lawyer shares, in percent (5% minimum). */
  serviceCharge: number;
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
