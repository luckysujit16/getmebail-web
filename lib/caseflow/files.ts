// Case documents on disk (storage/case-files/<request id>/...), never in the public folder.
// The app opens them through short-lived signed links: /api/files/<id>/?e=<expiry>&s=<signature>
import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { pool } from "../db";

export type FileKind = "vakalatnama" | "vakalatnama_signed" | "application";
export type CaseFile = { id: number; name: string; mime: string; size: number; createdAt: string };

export const ROOT = path.join(process.cwd(), "storage", "case-files");
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const UPLOAD_TYPES: Record<string, string> = {
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
};
const EXT_TYPES: Record<string, string> = { ".pdf": "application/pdf", ".doc": "application/msword", ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };

/** The upload's real type, from its declared type or its file name. null = not allowed. */
export function uploadType(name: string, declared: string): string | null {
  if (UPLOAD_TYPES[declared]) return declared;
  return EXT_TYPES[path.extname(name).toLowerCase()] ?? null;
}

const safeName = (s: string) => s.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "document";

export async function saveCaseFile(enquiryId: number, kind: FileKind, name: string, mime: string, data: Buffer): Promise<number> {
  const dir = path.join(ROOT, String(enquiryId));
  await mkdir(dir, { recursive: true });
  const stored = `${Date.now()}-${randomBytes(4).toString("hex")}-${safeName(name)}`;
  await writeFile(path.join(dir, stored), data);
  const [r] = await pool.query<ResultSetHeader>(
    "INSERT INTO case_files (enquiry_id, kind, name, mime, size, path) VALUES (?, ?, ?, ?, ?, ?)",
    [enquiryId, kind, safeName(name), mime, data.length, path.join(String(enquiryId), stored)],
  );
  return r.insertId;
}

export async function getCaseFile(id: number) {
  const [rows] = await pool.query<RowDataPacket[]>("SELECT * FROM case_files WHERE id = ?", [id]);
  return rows[0];
}

export async function readCaseFile(id: number): Promise<{ name: string; mime: string; data: Buffer } | null> {
  const f = await getCaseFile(id);
  if (!f) return null;
  const full = path.join(ROOT, f.path);
  if (!full.startsWith(ROOT)) return null;
  return { name: f.name, mime: f.mime, data: await readFile(full) };
}

export async function caseFileInfo(id: number | null | undefined): Promise<CaseFile | null> {
  if (!id) return null;
  const f = await getCaseFile(id);
  return f ? { id: f.id, name: f.name, mime: f.mime, size: f.size, createdAt: new Date(f.created_at).toISOString() } : null;
}

const secret = () => process.env.AUTH_SECRET || process.env.ADMIN_SECRET || "getmebail-dev-secret";
const sign = (id: number, exp: number) => createHmac("sha256", secret()).update(`file:${id}:${exp}`).digest("hex").slice(0, 32);

/** A link to a file that works for `hours` without signing in (for opening, printing and sharing from the app). */
export function signedFileUrl(origin: string, id: number, hours = 24) {
  const exp = Math.floor(Date.now() / 1000) + hours * 3600;
  return `${origin}/api/files/${id}/?e=${exp}&s=${sign(id, exp)}`;
}

export function checkFileSignature(id: number, exp: number, s: string) {
  if (!exp || exp < Date.now() / 1000) return false;
  const want = sign(id, exp);
  return s.length === want.length && timingSafeEqual(Buffer.from(s), Buffer.from(want));
}

/** Server address as the phone reached it (so links work on the same Wi-Fi). PUBLIC_URL in .env overrides it. */
export function originOf(req: Request) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, "");
  const u = new URL(req.url);
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? u.host;
  const proto = req.headers.get("x-forwarded-proto") ?? u.protocol.replace(":", "");
  return `${proto}://${host}`;
}
