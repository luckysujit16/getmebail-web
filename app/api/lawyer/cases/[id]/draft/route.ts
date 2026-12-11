import { uploadDraft } from "@/lib/caseflow/flow";
import { MAX_UPLOAD_BYTES, originOf, uploadType } from "@/lib/caseflow/files";
import { json, preflight, withLawyer } from "../../../../_shared";

export const dynamic = "force-dynamic";

// POST /api/lawyer/cases/:id/draft/  multipart: file (PDF or Word, up to 10 MB), note?  -> flow
// The lawyer uploads the application draft for the client to review.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withLawyer(req, async (lawyer) => {
    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    if (!file || typeof file === "string") return json({ error: "Choose the application file (PDF or Word)." }, 400);
    const mime = uploadType(file.name, file.type);
    if (!mime) return json({ error: "Upload a PDF or Word file (.pdf, .doc, .docx)." }, 400);
    if (file.size > MAX_UPLOAD_BYTES) return json({ error: "The file is bigger than 10 MB." }, 400);
    if (file.size === 0) return json({ error: "The file is empty." }, 400);
    const data = Buffer.from(await file.arrayBuffer());
    return json(await uploadDraft(lawyer.id, Number(id), { name: file.name, mime, data }, String(form?.get("note") ?? ""), originOf(req)));
  });
}

export const OPTIONS = preflight;
