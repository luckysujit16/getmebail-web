"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { deleteEnquiry, ENQUIRY_STATUSES, setEnquiryStatus, type EnquiryStatus } from "@/lib/enquiries";
import { MAX_CONSULTATION_FEE, setConsultationFee } from "@/lib/settings";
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

export async function changeLawyerStatus(form: FormData) {
  await requireAdmin();
  const status = str(form, "status");
  const returnTo = str(form, "returnTo") || "/admin/lawyers/";
  if (!(LAWYER_STATUSES as readonly string[]).includes(status)) back(returnTo, "Invalid status.");
  try {
    await setLawyerStatus(str(form, "id"), status as LawyerStatus);
  } catch (e) {
    console.error(e);
    back(returnTo, "Could not change the status. Check the server log.");
  }
  refreshPublic();
  const name = str(form, "name") || "Lawyer";
  go(returnTo, "success", status === "active" ? `${name} is now active.` : `${name} is now ${status}.`);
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

export async function changeClientStatus(form: FormData) {
  await requireAdmin();
  const status = str(form, "status");
  const returnTo = str(form, "returnTo") || "/admin/clients/";
  if (!(CLIENT_STATUSES as readonly string[]).includes(status)) back(returnTo, "Invalid status.");
  try {
    await setClientStatus(Number(str(form, "id")), status as ClientStatus);
  } catch (e) {
    console.error(e);
    back(returnTo, "Could not change the status. Check the server log.");
  }
  const name = str(form, "name") || "Client";
  go(returnTo, "success", status === "active" ? `${name} is active again.` : `${name} is now suspended.`);
}

export async function changeCaseStatus(form: FormData) {
  await requireAdmin();
  const status = str(form, "status");
  const caseNo = str(form, "caseNo");
  const returnTo = str(form, "returnTo") || "/admin/cases/";
  if (!(CASE_STATUSES as readonly string[]).includes(status)) back(returnTo, "Invalid status.");
  try {
    await setCaseStatus(caseNo, status as CaseStatus);
  } catch (e) {
    console.error(e);
    back(returnTo, "Could not update the case. Check the server log.");
  }
  revalidatePath("/admin/cases/");
  go(returnTo, "success", `${caseNo} is now ${status.replace("_", " ")}.`);
}

export async function changeEnquiryStatus(form: FormData) {
  await requireAdmin();
  const status = str(form, "status");
  const id = Number(str(form, "id"));
  const returnTo = str(form, "returnTo") || "/admin/enquiries/";
  if (!(ENQUIRY_STATUSES as readonly string[]).includes(status) || !id) back(returnTo, "Invalid status.");
  try {
    await setEnquiryStatus(id, status as EnquiryStatus);
  } catch (e) {
    console.error(e);
    back(returnTo, "Could not update the request. Check the server log.");
  }
  revalidatePath("/admin/enquiries/");
  go(returnTo, "success", `Request #${id} is now ${status.replace("_", " ")}.`);
}

export async function saveSettings(form: FormData) {
  await requireAdmin();
  const raw = str(form, "consultationFee").trim();
  const fee = Number(raw);
  if (raw === "" || !Number.isInteger(fee) || fee < 0 || fee > MAX_CONSULTATION_FEE)
    back("/admin/settings/", `Consultation fee must be a whole number of rupees between 0 and ${MAX_CONSULTATION_FEE}.`);
  try {
    await setConsultationFee(fee);
  } catch (e) {
    console.error(e);
    back("/admin/settings/", "Could not save settings. Check the server log.");
  }
  revalidatePath("/admin/settings/");
  go("/admin/settings/", "success", fee === 0 ? "Consultation is now free." : `Consultation fee set to ₹${fee}.`);
}

export async function removeEnquiry(form: FormData) {
  await requireAdmin();
  const id = Number(str(form, "id"));
  const returnTo = str(form, "returnTo") || "/admin/enquiries/";
  if (!id) back(returnTo, "Request not found.");
  try {
    await deleteEnquiry(id);
  } catch (e) {
    console.error(e);
    back(returnTo, "Could not delete the request. Check the server log.");
  }
  revalidatePath("/admin/enquiries/");
  go(returnTo, "success", `Request #${id} deleted.`);
}
