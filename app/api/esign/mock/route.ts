import type { RowDataPacket } from "mysql2/promise";
import { completeSigning } from "@/lib/caseflow/flow";
import { pool } from "@/lib/db";
import { ensureSchema } from "@/lib/schema";

export const dynamic = "force-dynamic";

// Test signing page used while ESIGN_PROVIDER=mock. Looks like an Aadhaar eSign step but checks nothing real:
// any name and the code 123456 "sign" the Vakalatnama. Replace with a real provider before going live (lib/caseflow/esign.ts).

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function page(body: string) {
  return new Response(
    `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign Vakalatnama</title>
<style>body{font-family:system-ui,sans-serif;background:#000;color:#fff;margin:0;padding:24px;max-width:480px}
h1{font-size:22px}p{color:#bbb;line-height:1.5}label{display:block;margin:14px 0 6px;font-size:13px;color:#aaa}
input{width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid #444;background:#111;color:#fff;font-size:16px}
button{margin-top:20px;width:100%;padding:14px;border-radius:10px;border:0;background:#fff;color:#000;font-weight:700;font-size:16px}
.note{border:1px solid #facc15;color:#facc15;padding:10px;border-radius:10px;font-size:13px}.err{color:#f87171}</style></head><body>${body}</body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

async function find(ref: string) {
  await ensureSchema();
  const [[r]] = await pool.query<RowDataPacket[]>(
    "SELECT f.enquiry_id, f.vk_status, c.name FROM case_flows f LEFT JOIN clients c ON c.id = f.client_id WHERE f.vk_provider = 'mock' AND f.vk_provider_ref = ?",
    [ref],
  );
  return r;
}

function form(ref: string, name: string, error = "") {
  return page(`<p class="note">Test mode: this is not a real Aadhaar eSign. Use any name and the code 123456.</p>
<h1>Sign your Vakalatnama</h1><p>Request #${esc(ref)}. Enter your name as on Aadhaar, the last 4 digits of your Aadhaar and the OTP.</p>
${error ? `<p class="err">${esc(error)}</p>` : ""}
<form method="post"><input type="hidden" name="ref" value="${esc(ref)}">
<label>Name as on Aadhaar</label><input name="name" value="${esc(name)}" required>
<label>Aadhaar last 4 digits</label><input name="last4" inputmode="numeric" maxlength="4" pattern="\\d{4}" required>
<label>OTP sent to your Aadhaar mobile</label><input name="otp" inputmode="numeric" maxlength="6" required>
<button type="submit">Sign with Aadhaar</button></form>`);
}

export async function GET(req: Request) {
  const ref = new URL(req.url).searchParams.get("ref") ?? "";
  const r = await find(ref);
  if (!r) return page("<h1>Link not found</h1><p>Open the Vakalatnama again from the GetMeBail app.</p>");
  if (r.vk_status === "signed") return page("<h1>Already signed</h1><p>You can close this page and go back to the GetMeBail app.</p>");
  return form(ref, r.name ?? "");
}

export async function POST(req: Request) {
  const f = await req.formData();
  const ref = String(f.get("ref") ?? "");
  const name = String(f.get("name") ?? "").trim();
  const r = await find(ref);
  if (!r) return page("<h1>Link not found</h1>");
  if (!/^\d{4}$/.test(String(f.get("last4") ?? ""))) return form(ref, name, "Enter the last 4 digits of your Aadhaar.");
  if (String(f.get("otp") ?? "") !== "123456") return form(ref, name, "That OTP is not correct. In test mode it is 123456.");
  if (name.length < 2) return form(ref, name, "Enter your name.");
  await completeSigning(ref, { signerName: name });
  return page("<h1>Signed ✓</h1><p>Your Vakalatnama is signed. Close this page and go back to the GetMeBail app.</p>");
}
