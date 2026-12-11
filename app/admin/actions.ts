"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/actionResult";
import { assignLawyer, deleteEnquiry, ENQUIRY_STATUSES, setEnquiryBudget, setEnquiryStatus, type EnquiryStatus } from "@/lib/enquiries";
import { setEscrow } from "@/lib/caseflow/flow";
import { REVIEW_STATUSES, setReviewStatus, type ReviewStatus } from "@/lib/reviews";
import { MAX_FEE_SETTING, setConsultationFee } from "@/lib/settings";
import { checkCredentials, endSession, requireAdmin, startSession } from "@/lib/adminAuth";
import {
  CASE_STATUSES,
  CLIENT_STATUSES,
  setClientStatus,
  type ClientStatus,
  createClient,
  createLawyer,
  setCaseStatus,
  setLawyerStatus,
  LAWYER_STATUSES,
  updateClient,
  updateLawyer,
  validateClient,
  validateLawyer,
  type CaseStatus,
  type ClientInput,
  type LawyerInput,
  type LawyerStatus,
} from "@/lib/adminData";

const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const num = (f: FormData, k: string) => Number(f.get(k) ?? 0);
/** Redirect and show a bottom-right toast (see app/admin/Toaster.tsx). Keeps any query string already on `path`. */
function go(path: string, type: "success" | "error", msg: string): never {
  const url = new URL(path, "http://x");
  url.searchParams.set("toast", type);
  url.searchParams.set("msg", msg);
  redirect(url.pathname + url.search);
}
const back = (path: string, error: string) => go(path, "error", error);

/** A validation or save error in an inline admin action: shown as an error toast, no page change. */
class Fail extends Error {}
function fail(message: string): never {
  throw new Fail(message);
}
/**
 * Runs an inline admin action (status change, budget, delete, settings) and returns the message for the toast
 * instead of redirecting, so the page updates in place. Redirects (e.g. signed out) still go through.
 */
async function attempt(run: () => Promise<string>): Promise<ActionResult> {
  try {
    return { ok: true, message: await run() };
  } catch (e) {
    if (e instanceof Fail) return { ok: false, message: e.message };
    throw e;
  }
}

export async function login(form: FormData) {
  if (!checkCredentials(str(form, "username"), str(form, "password"))) back("/admin/login/", "Wrong username or password.");
  await startSession();
  go("/admin/", "success", "Signed in.");
}

export async function logout() {
  await endSession();
  go("/admin/login/", "success", "Signed out.");
}

function readLawyer(form: FormData): LawyerInput {
  return {
    name: str(form, "name"),
    phone: str(form, "phone"),
    email: str(form, "email"),
    title: str(form, "title"),
    city: str(form, "city"),
    practiceAreas: form.getAll("practiceAreas").map(String),
    experience: num(form, "experience"),
    rating: num(form, "rating"),
    reviews: num(form, "reviews"),
    casesHandled: num(form, "casesHandled"),
    fee: num(form, "fee"),
    // One optional box per area: "areaFee:Family Law". Empty means "use the default fee".
    areaFees: Object.fromEntries(
      [...form.entries()]
        .filter(([k, v]) => k.startsWith("areaFee:") && String(v).trim() !== "")
        .map(([k, v]) => [k.slice("areaFee:".length), Math.round(Number(v))]),
    ),
    serviceCharge: num(form, "serviceCharge"),
    languages: str(form, "languages").split(",").map((s) => s.trim()).filter(Boolean),
    bio: str(form, "bio"),
    education: str(form, "education"),
    responseTime: str(form, "responseTime"),
    status: str(form, "status") as LawyerStatus,
  };
}

const dbError = (e: unknown) =>
  (e as { code?: string }).code === "ER_DUP_ENTRY" ? "That phone number is already used by someone else." : "Could not save. Check the server log.";

function refreshPublic() {
  // Public pages read lawyers on every request, but clear any cached copies just in case.
  revalidatePath("/", "layout");
}

export async function saveLawyer(form: FormData) {
  await requireAdmin();
  const id = str(form, "id");
  const formPath = id ? `/admin/lawyers/${id}/` : "/admin/lawyers/new/";
  const data = readLawyer(form);
  const error = validateLawyer(data);
  if (error) back(formPath, error);
  try {
    if (id) await updateLawyer(id, data);
    else await createLawyer(data);
  } catch (e) {
    console.error(e);
    back(formPath, dbError(e));
  }
  refreshPublic();
  go("/admin/lawyers/", "success", id ? `${data.name} saved.` : `${data.name} added.`);
}

export async function changeLawyerStatus(form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const status = str(form, "status");
    if (!(LAWYER_STATUSES as readonly string[]).includes(status)) fail("Invalid status.");
    try {
      await setLawyerStatus(str(form, "id"), status as LawyerStatus);
    } catch (e) {
      console.error(e);
      fail("Could not change the status. Check the server log.");
    }
    refreshPublic();
    const name = str(form, "name") || "Lawyer";
    revalidatePath("/admin", "layout");
    return status === "active" ? `${name} is now active.` : `${name} is now ${status}.`;
  });
}

export async function saveClient(form: FormData) {
  await requireAdmin();
  const id = Number(str(form, "id")) || 0;
  const formPath = id ? `/admin/clients/${id}/` : "/admin/clients/new/";
  const data: ClientInput = {
    name: str(form, "name"),
    phone: str(form, "phone"),
    email: str(form, "email"),
    city: str(form, "city"),
    status: (str(form, "status") || "active") as ClientStatus,
  };
  const error = validateClient(data);
  if (error) back(formPath, error);
  try {
    if (id) await updateClient(id, data);
    else await createClient(data);
  } catch (e) {
    console.error(e);
    back(formPath, dbError(e));
  }
  go("/admin/clients/", "success", id ? `${data.name} saved.` : `${data.name} added.`);
}

export async function changeClientStatus(form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const status = str(form, "status");
    if (!(CLIENT_STATUSES as readonly string[]).includes(status)) fail("Invalid status.");
    try {
      await setClientStatus(Number(str(form, "id")), status as ClientStatus);
    } catch (e) {
      console.error(e);
      fail("Could not change the status. Check the server log.");
    }
    const name = str(form, "name") || "Client";
    revalidatePath("/admin", "layout");
    return status === "active" ? `${name} is active again.` : `${name} is now suspended.`;
  });
}

export async function changeCaseStatus(form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const status = str(form, "status");
    const caseNo = str(form, "caseNo");
    if (!(CASE_STATUSES as readonly string[]).includes(status)) fail("Invalid status.");
    try {
      await setCaseStatus(caseNo, status as CaseStatus);
    } catch (e) {
      console.error(e);
      fail("Could not update the case. Check the server log.");
    }
    revalidatePath("/admin", "layout");
    return `${caseNo} is now ${status.replace("_", " ")}.`;
  });
}

export async function changeEnquiryStatus(form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const status = str(form, "status");
    const id = Number(str(form, "id"));
    if (!(ENQUIRY_STATUSES as readonly string[]).includes(status) || !id) fail("Invalid status.");
    try {
      await setEnquiryStatus(id, status as EnquiryStatus);
    } catch (e) {
      console.error(e);
      fail(e instanceof Error && e.message.startsWith("Use Assign") ? e.message : "Could not update the request. Check the server log.");
    }
    revalidatePath("/admin", "layout");
    return `Request #${id} is now ${status.replace("_", " ")}.`;
  });
}

export async function saveSettings(form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const read = (k: string) => {
      const raw = str(form, k).trim();
      const n = Number(raw);
      return raw !== "" && Number.isInteger(n) && n >= 0 && n <= MAX_FEE_SETTING ? n : null;
    };
    const fee = read("consultationFee");
    if (fee === null) fail(`The fee must be a whole number of rupees between 0 and ${MAX_FEE_SETTING}.`);
    try {
      await setConsultationFee(fee!);
    } catch (e) {
      console.error(e);
      fail("Could not save settings. Check the server log.");
    }
    revalidatePath("/admin", "layout");
    return "Settings saved.";
  });
}

export async function saveEnquiryBudget(form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const id = Number(str(form, "id"));
    const budget = Number(str(form, "budget").replace(/[,\s]/g, ""));
    const range = Number(str(form, "range").replace(/[,\s]/g, "") || "0");
    if (!id) fail("Request not found.");
    if (!Number.isInteger(budget) || budget <= 0 || budget > 100_000_000) fail("Enter the client's budget in rupees.");
    if (!Number.isInteger(range) || range < 0 || range > budget) fail("Range must be 0 or more, and not more than the budget.");
    try {
      await setEnquiryBudget(id, budget, range);
    } catch (e) {
      console.error(e);
      fail("Could not save the budget. Check the server log.");
    }
    const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
    revalidatePath("/admin", "layout");
    return `Request #${id}: budget ${inr(budget - range)} to ${inr(budget + range)} saved.`;
  });
}

export async function removeEnquiry(form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const id = Number(str(form, "id"));
    if (!id) fail("Request not found.");
    try {
      await deleteEnquiry(id);
    } catch (e) {
      console.error(e);
      fail("Could not delete the request. Check the server log.");
    }
    revalidatePath("/admin", "layout");
    return `Request #${id} deleted.`;
  });
}

export async function changeReviewStatus(form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const id = Number(str(form, "id"));
    const status = str(form, "status");
    if (!id || !(REVIEW_STATUSES as readonly string[]).includes(status)) fail("Invalid review.");
    let lawyerName = "the lawyer";
    try {
      ({ lawyerName } = await setReviewStatus(id, status as ReviewStatus));
    } catch (e) {
      console.error(e);
      fail("Could not update the review. Check the server log.");
    }
    refreshPublic();
    revalidatePath("/admin", "layout");
    return status === "hidden" ? `Review hidden. ${lawyerName}'s rating is updated.` : `Review shown again. ${lawyerName}'s rating is updated.`;
  });
}

/** Assign a lawyer to a case request. The client sees "Lawyer assigned" in the app and pays the aggregator fee to see who. */
export async function assignLawyerToEnquiry(form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const id = Number(str(form, "id"));
    const lawyerId = str(form, "lawyerId");
    if (!id || !lawyerId) fail("Pick a lawyer.");
    let result = { lawyerName: "", aggregatorFee: 0 };
    try {
      result = await assignLawyer(id, lawyerId);
    } catch (e) {
      console.error(e);
      fail(e instanceof Error ? e.message : "Could not assign the lawyer. Check the server log.");
    }
    revalidatePath("/admin", "layout");
    const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;
    return `${result.lawyerName} assigned to request #${id}. Client pays ${inr(result.aggregatorFee)} (personally) or ${inr(result.aggregatorFee * 2)} (through GetMeBail).`;
  });
}

/** Release the escrowed case fee to the lawyer after the result, or refund it to the client. */
export async function changeEscrow(form: FormData): Promise<ActionResult> {
  return attempt(async () => {
    await requireAdmin();
    const id = Number(str(form, "id"));
    const to = str(form, "to");
    if (!id || (to !== "released" && to !== "refunded")) fail("Pick release or refund.");
    try {
      await setEscrow(id, to as "released" | "refunded");
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not update the payment.");
    }
    revalidatePath("/admin", "layout");
    return to === "released" ? `Case fee for request #${id} released to the lawyer.` : `Case fee for request #${id} refunded to the client.`;
  });
}
