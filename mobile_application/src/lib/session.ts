import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { create } from "zustand";

export type Role = "client" | "lawyer";

export type Client = { id: number; name: string; phone: string; email: string; city: string; status: "active" | "suspended" };

export type LawyerAccount = {
  id: string;
  name: string;
  phone: string;
  email: string;
  city: string;
  title: string;
  practiceAreas: string[];
  experience: number;
  /** Default case fee, used for any area without its own fee. */
  fee: number;
  /** Case fee per area of law. Missing areas use `fee`. */
  areaFees?: Record<string, number>;
  serviceCharge: number;
  barCouncilNo: string;
  languages?: string[];
  bio?: string;
  education?: string;
  responseTime?: string;
  rating?: number;
  reviews?: number;
  casesHandled?: number;
  status: "pending" | "active" | "suspended";
};

/** What the server returns for the signed-in user. */
export type Account = { role: "client"; client: Client } | { role: "lawyer"; lawyer: LawyerAccount };

const TOKEN = "gmb_session_token";
const ROLE = "gmb_session_role";

// Phones keep the token in the encrypted keychain/keystore. Expo web (browser) has no SecureStore, so it uses localStorage.
const web = Platform.OS === "web";
const storage = {
  get: (k: string) => (web ? Promise.resolve(globalThis.localStorage?.getItem(k) ?? null) : SecureStore.getItemAsync(k)),
  set: (k: string, v: string) => (web ? Promise.resolve(globalThis.localStorage?.setItem(k, v)) : SecureStore.setItemAsync(k, v)),
  clear: (k: string) => (web ? Promise.resolve(globalThis.localStorage?.removeItem(k)) : SecureStore.deleteItemAsync(k)),
};

type SessionState = {
  status: "loading" | "signedOut" | "signedIn";
  token: string | null;
  role: Role | null;
  client: Client | null;
  lawyer: LawyerAccount | null;
  load: () => Promise<string | null>;
  signIn: (token: string, account: Account) => Promise<void>;
  setAccount: (account: Account) => void;
  signOut: () => Promise<void>;
};

const fromAccount = (a: Account) =>
  a.role === "client" ? { role: a.role, client: a.client, lawyer: null } : { role: a.role, lawyer: a.lawyer, client: null };

export const useSession = create<SessionState>((set) => ({
  status: "loading",
  token: null,
  role: null,
  client: null,
  lawyer: null,
  load: async () => {
    const [token, role] = await Promise.all([storage.get(TOKEN).catch(() => null), storage.get(ROLE).catch(() => null)]);
    // The role is saved too, so the right home screen opens even when the server can't be reached.
    const ok = !!token && (role === "client" || role === "lawyer");
    set({ token: ok ? token : null, role: ok ? (role as Role) : null, status: ok ? "signedIn" : "signedOut" });
    return ok ? token : null;
  },
  signIn: async (token, account) => {
    await Promise.all([storage.set(TOKEN, token), storage.set(ROLE, account.role)]);
    set({ token, status: "signedIn", ...fromAccount(account) });
  },
  setAccount: (account) => set(fromAccount(account)),
  signOut: async () => {
    await Promise.all([storage.clear(TOKEN).catch(() => {}), storage.clear(ROLE).catch(() => {})]);
    set({ token: null, role: null, client: null, lawyer: null, status: "signedOut" });
  },
}));
