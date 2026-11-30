import { rankScore } from "./commission";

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

export const LAWYERS: Lawyer[] = [
  {
    id: "aarav-mehta",
    name: "Aarav Mehta",
    title: "Senior Advocate",
    city: "Mumbai",
    practiceAreas: ["Corporate", "Tax"],
    experience: 18,
    rating: 4.9,
    reviews: 212,
    casesHandled: 640,
    fee: 45000,
    commission: 22,
    languages: ["English", "Hindi", "Marathi"],
    bio: "Advises founders and mid-size companies on incorporation, shareholder disputes, mergers and tax structuring. Known for clear, practical advice and fast turnaround.",
    education: "LL.M., National Law School of India University",
    responseTime: "within 2 hours",
  },
  {
    id: "neha-kapoor",
    name: "Neha Kapoor",
    title: "Advocate",
    city: "Delhi",
    practiceAreas: ["Family Law", "Civil Litigation"],
    experience: 11,
    rating: 4.8,
    reviews: 168,
    casesHandled: 410,
    fee: 25000,
    commission: 17,
    languages: ["English", "Hindi", "Punjabi"],
    bio: "Handles divorce, custody, maintenance and domestic disputes with care and discretion. Prefers mediated settlements where possible, litigates firmly when needed.",
    education: "LL.B., Faculty of Law, University of Delhi",
    responseTime: "within 4 hours",
  },
  {
    id: "rohan-iyer",
    name: "Rohan Iyer",
    title: "Criminal Lawyer",
    city: "Bengaluru",
    practiceAreas: ["Criminal Defense"],
    experience: 14,
    rating: 4.7,
    reviews: 133,
    casesHandled: 380,
    fee: 35000,
    commission: 12,
    languages: ["English", "Kannada", "Tamil"],
    bio: "Bail applications, trial defense and appeals. Former public prosecutor with deep courtroom experience at sessions and high court level.",
    education: "LL.B., Bangalore University",
    responseTime: "within 3 hours",
  },
  {
    id: "sara-khan",
    name: "Sara Khan",
    title: "IP Counsel",
    city: "Hyderabad",
    practiceAreas: ["Intellectual Property", "Corporate"],
    experience: 9,
    rating: 4.9,
    reviews: 97,
    casesHandled: 260,
    fee: 30000,
    commission: 20,
    languages: ["English", "Hindi", "Urdu", "Telugu"],
    bio: "Trademark registration, copyright, licensing and infringement notices for startups, creators and product companies.",
    education: "LL.M. (IP), NALSAR University of Law",
    responseTime: "within 1 hour",
  },
  {
    id: "vikram-singh",
    name: "Vikram Singh",
    title: "Property Lawyer",
    city: "Jaipur",
    practiceAreas: ["Property & Real Estate", "Civil Litigation"],
    experience: 21,
    rating: 4.6,
    reviews: 245,
    casesHandled: 820,
    fee: 20000,
    commission: 8,
    languages: ["English", "Hindi", "Rajasthani"],
    bio: "Title verification, sale deeds, tenancy disputes and partition suits. Two decades of property work across Rajasthan.",
    education: "LL.B., University of Rajasthan",
    responseTime: "within 6 hours",
  },
  {
    id: "ananya-rao",
    name: "Ananya Rao",
    title: "Employment Lawyer",
    city: "Chennai",
    practiceAreas: ["Employment", "Consumer Rights"],
    experience: 7,
    rating: 4.8,
    reviews: 84,
    casesHandled: 190,
    fee: 15000,
    commission: 15,
    languages: ["English", "Tamil", "Telugu"],
    bio: "Wrongful termination, unpaid dues, workplace harassment complaints and employment contract reviews for employees and employers.",
    education: "LL.B., Tamil Nadu Dr. Ambedkar Law University",
    responseTime: "within 2 hours",
  },
  {
    id: "kabir-desai",
    name: "Kabir Desai",
    title: "Tax Consultant & Advocate",
    city: "Ahmedabad",
    practiceAreas: ["Tax", "Corporate"],
    experience: 16,
    rating: 4.5,
    reviews: 121,
    casesHandled: 450,
    fee: 28000,
    commission: 6,
    languages: ["English", "Gujarati", "Hindi"],
    bio: "Income tax notices, GST disputes, assessments and appeals before tribunals for individuals and businesses.",
    education: "LL.B., Gujarat University; Chartered Accountant",
    responseTime: "within 8 hours",
  },
  {
    id: "meera-nair",
    name: "Meera Nair",
    title: "Immigration Lawyer",
    city: "Kochi",
    practiceAreas: ["Immigration", "Family Law"],
    experience: 12,
    rating: 4.7,
    reviews: 102,
    casesHandled: 300,
    fee: 22000,
    commission: 10,
    languages: ["English", "Malayalam", "Hindi"],
    bio: "Visas, OCI, NRI property and family matters, and document attestation for clients moving abroad or returning home.",
    education: "LL.B., Government Law College, Ernakulam",
    responseTime: "within 5 hours",
  },
  {
    id: "arjun-bose",
    name: "Arjun Bose",
    title: "Litigation Partner",
    city: "Kolkata",
    practiceAreas: ["Civil Litigation", "Property & Real Estate"],
    experience: 19,
    rating: 4.6,
    reviews: 150,
    casesHandled: 560,
    fee: 32000,
    commission: 5,
    languages: ["English", "Bengali", "Hindi"],
    bio: "Commercial suits, recovery claims, injunctions and contract disputes before civil courts and the Calcutta High Court.",
    education: "LL.M., University of Calcutta",
    responseTime: "within 12 hours",
  },
  {
    id: "priya-sharma",
    name: "Priya Sharma",
    title: "Consumer Rights Advocate",
    city: "Pune",
    practiceAreas: ["Consumer Rights", "Civil Litigation"],
    experience: 6,
    rating: 4.9,
    reviews: 76,
    casesHandled: 170,
    fee: 12000,
    commission: 25,
    languages: ["English", "Hindi", "Marathi"],
    bio: "Consumer forum complaints against builders, banks, insurers and e-commerce sellers. Straightforward fixed-fee representation.",
    education: "LL.B., ILS Law College, Pune",
    responseTime: "within 1 hour",
  },
  {
    id: "farhan-ali",
    name: "Farhan Ali",
    title: "Criminal & Cyber Law",
    city: "Lucknow",
    practiceAreas: ["Criminal Defense", "Intellectual Property"],
    experience: 10,
    rating: 4.4,
    reviews: 69,
    casesHandled: 220,
    fee: 18000,
    commission: 9,
    languages: ["English", "Hindi", "Urdu"],
    bio: "Cyber fraud, online defamation, cheque bounce and criminal complaints. Practical guidance from FIR to trial.",
    education: "LL.B., Lucknow University",
    responseTime: "within 6 hours",
  },
  {
    id: "isha-gupta",
    name: "Isha Gupta",
    title: "Family & Employment Lawyer",
    city: "Delhi",
    practiceAreas: ["Family Law", "Employment"],
    experience: 5,
    rating: 4.6,
    reviews: 41,
    casesHandled: 95,
    fee: 10000,
    commission: 14,
    languages: ["English", "Hindi"],
    bio: "Affordable help with separation agreements, maintenance claims and workplace disputes for first-time clients.",
    education: "LL.B., Symbiosis Law School",
    responseTime: "within 3 hours",
  },
];

export function rankedLawyers(list: Lawyer[] = LAWYERS): Lawyer[] {
  return [...list].sort((a, b) => rankScore(b) - rankScore(a));
}

export function getLawyer(id: string): Lawyer | undefined {
  return LAWYERS.find((l) => l.id === id);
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
