import { createCase, listCases, NotFoundError } from "@/lib/data";
import { json, preflight, serverError } from "../_shared";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return json(await listCases());
  } catch (err) {
    return serverError(err);
  }
}

// POST /api/cases  { lawyerId, title, description }
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as { lawyerId?: string; title?: string; description?: string };
    if (!body.lawyerId || !body.title || body.title.trim().length < 3) {
      return json({ error: "lawyerId and a title of at least 3 characters are required" }, 400);
    }
    return json(await createCase({ lawyerId: body.lawyerId, title: body.title, description: body.description }), 201);
  } catch (err) {
    if (err instanceof NotFoundError) return json({ error: err.message }, 404);
    return serverError(err);
  }
}

export const OPTIONS = preflight;
