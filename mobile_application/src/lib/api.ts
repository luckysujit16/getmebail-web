import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import type { Lawyer } from "./lawyers";
import { useSession, type Account, type LawyerAccount, type Role } from "./session";

// API routes live in the Next.js website (app/api). Set EXPO_PUBLIC_API_URL in .env to your PC address, e.g. http://192.168.1.102:3001
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3001";
export const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 10000 });

// Send the session token with every request, and go back to sign-in if the server says it's no longer valid.
api.interceptors.request.use((config) => {
  const token = useSession.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
api.interceptors.response.use(undefined, (error) => {
  const status = error?.response?.status;
  if ((status === 401 || status === 403) && useSession.getState().token) {
    queryClient.clear();
    void useSession.getState().signOut();
  }
  return Promise.reject(error);
});

/** The server's error message (e.g. "That code is not correct."), or a fallback. */
export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again.") {
  if (axios.isAxiosError(error)) {
    const msg = (error.response?.data as { error?: string } | undefined)?.error;
    if (msg) return msg;
    if (!error.response) return `Can't reach the server at ${API_URL}. Check that it's running and you're on the same Wi-Fi.`;
  }
  return fallback;
}

export const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 30_000 } } });

// ---------- Sign up / sign in ----------

/** Existing account: signed in. New account: fill in the details form, then call register(). */
export type AuthResult =
  | { token: string; account: Account }
  | { needsProfile: true; signupToken: string; role: Role; prefill: { name: string; email: string; phone: string } };

export type NeedsProfile = Extract<AuthResult, { needsProfile: true }>;

async function finish(result: AuthResult): Promise<AuthResult> {
  if ("token" in result) {
    queryClient.clear();
    await useSession.getState().signIn(result.token, result.account);
  }
  return result;
}

export async function requestOtp(phone: string, role: Role) {
  return (await api.post<{ phone: string; isNewUser: boolean; devOtp?: string }>("/auth/request-otp/", { phone, role })).data;
}

export async function verifyOtp(input: { phone: string; code: string; role: Role }) {
  return finish((await api.post<AuthResult>("/auth/verify-otp/", input)).data);
}

/** Sends the Google ID token to our server, which checks it with Google. */
export async function googleSignIn(idToken: string, role: Role) {
  return finish((await api.post<AuthResult>("/auth/google/", { idToken, role })).data);
}

export type ClientProfile = { name: string; phone?: string; email?: string; city?: string };
export type LawyerProfile = ClientProfile & {
  title: string;
  city: string;
  barCouncilNo: string;
  practiceAreas: string[];
  experience: number;
  /** Default case fee (the lowest of areaFees). */
  fee: number;
  /** Case fee for each practice area. */
  areaFees: Record<string, number>;
  serviceCharge: number;
  languages?: string;
  bio?: string;
};

export async function register(signupToken: string, profile: ClientProfile | LawyerProfile) {
  return finish((await api.post<AuthResult>("/auth/register/", { signupToken, profile })).data);
}

/** On app start: load the saved token and check it with the server. */
export async function restoreSession() {
  const token = await useSession.getState().load();
  if (!token) return;
  try {
    const me = (await api.get<Account>("/auth/me/")).data;
    if (me.role !== useSession.getState().role) await useSession.getState().signIn(token, me);
    else useSession.getState().setAccount(me);
  } catch {
    // 401/403 already signed out in the interceptor. If the server is just unreachable, stay signed in;
    // screens show "Can't reach the server" with Retry.
  }
}

export async function signOut() {
  try {
    await api.post("/auth/logout/");
  } catch {
    // Sign out locally even if the server can't be reached.
  }
  queryClient.clear();
  await useSession.getState().signOut();
}

export type CaseStatus = "submitted" | "paid" | "lawyer_reviewing" | "in_progress" | "closed" | "cancelled";

export type Case = {
  id: string;
  lawyerId: string;
  lawyerName: string;
  title: string;
  description: string;
  fee: number;
  status: CaseStatus;
  createdAt: string;
};

export const STATUS_LABEL: Record<CaseStatus, string> = {
  submitted: "Submitted",
  paid: "Paid",
  lawyer_reviewing: "Lawyer reviewing",
  in_progress: "In progress",
  closed: "Closed",
  cancelled: "Cancelled",
};

/** How many of the three steps (submitted, payment secured, lawyer reviewing) are done. */
export const stepsDone = (s: CaseStatus) =>
  s === "submitted" ? 1 : s === "paid" ? 2 : s === "cancelled" ? 0 : 3;

export function useLawyers(params: { q?: string; area?: string | null } = {}) {
  const query = { q: params.q || undefined, area: params.area || undefined };
  return useQuery({
    queryKey: ["lawyers", query],
    queryFn: async () => (await api.get<Lawyer[]>("/lawyers/", { params: query })).data,
  });
}

export function useLawyer(id: string) {
  return useQuery({
    queryKey: ["lawyer", id],
    queryFn: async () => (await api.get<Lawyer>(`/lawyers/${encodeURIComponent(id)}/`)).data,
    enabled: !!id,
  });
}

export function useCases() {
  return useQuery({ queryKey: ["cases"], queryFn: async () => (await api.get<Case[]>("/cases/")).data });
}

export function useBookCase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { lawyerId: string; title: string; description: string; practiceArea?: string }) =>
      (await api.post<Case>("/cases/", input)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cases"] }),
  });
}

// ---------- Lawyer accounts ----------

export type LawyerCase = {
  id: string;
  clientName: string;
  title: string;
  description: string;
  fee: number;
  serviceChargeAmount: number;
  payout: number;
  status: CaseStatus;
  createdAt: string;
};

/** The signed-in lawyer's profile (with approval status) and the cases booked with them. */
/** A client our team assigned to this lawyer. Shown once the client has paid the aggregator fee. */
export type LawyerClient = {
  requestId: number;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  practiceArea: string;
  city: string;
  court: string;
  courtName: string;
  details: string;
  handling: Handling | null;
  caseFee: number;
  youReceive: number;
  assignedAt: string | null;
  paidAt: string | null;
};

/** Lawyer edits their own profile or fees. Name, mobile and Bar Council number can't be changed. */
export type LawyerUpdate = Partial<{
  title: string;
  city: string;
  email: string;
  experience: number;
  languages: string;
  education: string;
  responseTime: string;
  bio: string;
  practiceAreas: string[];
  areaFees: Record<string, number>;
  serviceCharge: number;
}>;

export function useUpdateLawyer() {
  return useMutation({
    mutationFn: async (input: LawyerUpdate) => (await api.post<{ lawyer: LawyerAccount }>("/lawyer/me/", input)).data.lawyer,
    onSuccess: (lawyer) => {
      useSession.getState().setAccount({ role: "lawyer", lawyer });
      void queryClient.invalidateQueries({ queryKey: ["lawyer-home"] });
    },
  });
}

export function useLawyerHome() {
  return useQuery({
    queryKey: ["lawyer-home"],
    queryFn: async () => {
      const data = (
        await api.get<{ lawyer: LawyerAccount; cases: LawyerCase[]; clients?: LawyerClient[]; waiting?: number }>("/lawyer/me/")
      ).data;
      useSession.getState().setAccount({ role: "lawyer", lawyer: data.lawyer });
      return data;
    },
  });
}

// ---------- Case requests (client tells us area of law, city and court; the team calls them) ----------

export const COURTS = [
  "Supreme Court",
  "High Court",
  "District / Civil Court",
  "Sessions Court",
  "Magistrate Court",
  "Family Court",
  "Consumer Commission",
  "Tribunal",
  "Not in court yet",
  "Other",
] as const;

export const CALL_TIMES = {
  morning: { label: "Morning", hours: "9 am – 12 pm" },
  afternoon: { label: "Afternoon", hours: "12 pm – 4 pm" },
  evening: { label: "Evening", hours: "4 pm – 8 pm" },
} as const;
export type CallTime = keyof typeof CALL_TIMES;

export type EnquiryStatus = "new" | "contacted" | "lawyer_assigned" | "closed";

/** How the client goes ahead once a lawyer is assigned. GetMeBail handling costs 2x the aggregator fee, personal 1x. */
export const HANDLING = {
  getmebail: {
    title: "Complete my case through GetMeBail",
    body: "We stay with you from start to end: the lawyer, updates and payments all go through GetMeBail.",
    multiplier: 2,
  },
  personal: {
    title: "I'll handle it personally",
    body: "You get the lawyer's details and deal with them directly.",
    multiplier: 1,
  },
} as const;
export type Handling = keyof typeof HANDLING;
export type Enquiry = {
  id: number;
  practiceArea: string;
  city: string;
  court: string;
  courtName: string;
  details: string;
  callTime: CallTime | null;
  fee: number;
  paymentStatus: "unpaid" | "paid";
  /** Set by our team after the call. null until then. */
  budget: number | null;
  budgetRange: number | null;
  budgetMin: number | null;
  budgetMax: number | null;
  /** True once our team has assigned a lawyer. Who it is stays hidden until the aggregator fee is paid. */
  lawyerAssigned: boolean;
  /** 1x aggregator fee for the assigned lawyer. Personally = 1x, through GetMeBail = 2x. */
  aggregatorFee: number | null;
  handling: Handling | null;
  aggregatorPaid: number | null;
  aggregatorPaymentStatus: "unpaid" | "paid";
  status: EnquiryStatus;
  createdAt: string;
};

export const ENQUIRY_STATUS_LABEL: Record<EnquiryStatus, string> = {
  new: "We'll call you soon",
  contacted: "Our team contacted you",
  lawyer_assigned: "Lawyer assigned",
  closed: "Closed",
};

export function useEnquiries() {
  return useQuery({ queryKey: ["enquiries"], queryFn: async () => (await api.get<Enquiry[]>("/enquiries/")).data });
}

export function useCreateEnquiry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { practiceArea: string; otherArea?: string; city: string; court: string; courtName?: string; details?: string; callTime: CallTime }) =>
      (await api.post<Enquiry>("/enquiries/", input)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["enquiries"] }),
  });
}

/** Consultation fee (rupees) set by the admin. 0 = free. */
export function useConsultationFee() {
  return useQuery({
    queryKey: ["consultation-fee"],
    queryFn: async () => (await api.get<{ fee: number }>("/consultation-fee/")).data.fee,
    staleTime: 0,
  });
}

/** Pays the consultation fee for a request. Simulated until a payment gateway (Razorpay) is added. */
export function usePayEnquiry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => (await api.post<Enquiry>(`/enquiries/${id}/pay/`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["enquiries"] }),
  });
}

/**
 * Pays the aggregator fee to see the lawyer our team assigned: 2x through GetMeBail, 1x personally.
 * Simulated until Razorpay is added.
 */
export function usePayAggregator(id: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (handling: Handling) => (await api.post<Enquiry>(`/enquiries/${id}/pay-aggregator/`, { handling })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["enquiries"] });
      qc.invalidateQueries({ queryKey: ["assigned", id] });
    },
  });
}

/** The client's own review of a lawyer for a request. Hidden means our team hid it, so it doesn't count. */
export type MyReview = { stars: number; comment: string; status: "visible" | "hidden" };
export type AssignedLawyer = Lawyer & { phone: string; myReview: MyReview | null };

/** The assigned lawyer with their mobile number. Only works once the aggregator fee is paid. */
export function useAssignedLawyer(id: number, enabled: boolean) {
  return useQuery({
    queryKey: ["assigned", id],
    queryFn: async () => (await api.get<{ enquiry: Enquiry; lawyer: AssignedLawyer | null }>(`/enquiries/${id}/lawyer/`)).data,
    enabled: enabled && id > 0,
  });
}

/** Rate the lawyer assigned to a request (1 to 5 stars, optional comment). Sending again changes your review. */
export function useSaveReview(enquiryId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { lawyerId: string; stars: number; comment: string }) =>
      (await api.post<{ stars: number; comment: string; rating: number; reviews: number }>(`/enquiries/${enquiryId}/reviews/`, input)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["assigned", enquiryId] }),
  });
}
