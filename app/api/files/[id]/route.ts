import { checkFileSignature, readCaseFile } from "@/lib/caseflow/files";

export const dynamic = "force-dynamic";

// GET /api/files/:id/?e=<expiry>&s=<signature>  -> a case document. Links are made by the server and expire.
// ?download=1 saves the file instead of opening it.
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = new URL(req.url);
  const n = Number(id);
  if (!checkFileSignature(n, Number(u.searchParams.get("e")), u.searchParams.get("s") ?? "")) {
    return new Response("This link has expired. Open the document again from the GetMeBail app.", { status: 403 });
  }
  const f = await readCaseFile(n).catch(() => null);
  if (!f) return new Response("Not found", { status: 404 });
  const disposition = u.searchParams.get("download") ? "attachment" : "inline";
  return new Response(new Uint8Array(f.data), {
    headers: {
      "Content-Type": f.mime,
      "Content-Disposition": `${disposition}; filename="${f.name.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
