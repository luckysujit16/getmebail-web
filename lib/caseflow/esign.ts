// Aadhaar eSign for the Vakalatnama, behind a small provider interface so the real service can be swapped in.
//
// ESIGN_PROVIDER in .env picks the provider. Today only "mock" exists: it opens a test page on this server
// where the client "signs" with any name and the code 123456. No Aadhaar data is used and nothing is legally signed.
//
// To add a real provider (recommended: Leegality; Digio or Setu also work), write an object that implements
// ESignProvider below and register it in PROVIDERS:
//   start()      upload the PDF, name the signer, ask for Aadhaar eSign, return the provider's document id + signing link
//   fetchSigned() ask the provider for the status and, once signed, the signed PDF
//   webhook()    (optional) read the provider's callback at /api/esign/webhook/ and say which document was signed
// Keys go in .env (e.g. ESIGN_API_KEY, ESIGN_BASE_URL). Nothing else in the app needs to change.
import { randomBytes } from "crypto";

export type SignStatus = { status: "pending" | "signed" | "failed"; pdf?: Buffer; signerName?: string; detail?: string };

export interface ESignProvider {
  id: string;
  label: string;
  /** Sends the PDF for Aadhaar eSign. signUrl is opened in the client's phone browser. */
  start(input: {
    pdf: Buffer;
    fileName: string;
    signer: { name: string; phone: string; email: string };
    reference: string;
    origin: string;
  }): Promise<{ ref: string; signUrl: string }>;
  /** Current status; includes the signed PDF once signed. */
  fetchSigned(ref: string): Promise<SignStatus>;
  /** Reads a provider callback. Returns the provider's document id that changed, or null. */
  webhook?(req: Request): Promise<string | null>;
}

const mock: ESignProvider = {
  id: "mock",
  label: "Test eSign (not legally valid)",
  async start({ origin }) {
    const ref = `MOCK-${randomBytes(6).toString("hex").toUpperCase()}`;
    return { ref, signUrl: `${origin}/api/esign/mock/?ref=${ref}` };
  },
  // The mock page completes the signature itself (see app/api/esign/mock/route.ts).
  async fetchSigned() {
    return { status: "pending" };
  },
};

const PROVIDERS: Record<string, ESignProvider> = { mock };

export function esignProvider(): ESignProvider {
  const id = (process.env.ESIGN_PROVIDER || "mock").toLowerCase();
  const p = PROVIDERS[id];
  if (!p) {
    console.warn(`[GetMeBail eSign] Unknown ESIGN_PROVIDER "${id}". Using the test provider.`);
    return mock;
  }
  return p;
}

export function providerById(id: string | null | undefined): ESignProvider | undefined {
  return id ? PROVIDERS[id] : undefined;
}
