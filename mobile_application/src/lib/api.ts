import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import type { Lawyer } from "./lawyers";

// API routes live in the Next.js website (app/api). Set EXPO_PUBLIC_API_URL in .env to your PC address, e.g. http://192.168.1.102:3001
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3001";
export const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 10000 });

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
    mutationFn: async (input: { lawyerId: string; title: string; description: string }) =>
      (await api.post<Case>("/cases/", input)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cases"] }),
  });
}
