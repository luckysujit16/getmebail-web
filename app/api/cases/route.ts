import { createCase, listCases, NotFoundError } from "@/lib/data";
import { json, preflight, withClient } from "../_shared";

export const dynamic = "force-dynamic";

// GET /api/cases/  -> the signed-in client's own cases
export async function GET(req: Request) {
  return withClient(req, async (client) => json(await listCases(client.id)));
}

// POST /api/cases/  { lawyerId, title, description, practiceArea? }  -> books a case for the signed-in client
export async function POST(req: Request) {
  return withClient(req, async (client) => {
    const body = (await req.json().catch(() => ({}))) as { lawyerId?: string; title?: string; description?: string; practiceArea?: string };
    if (!body.lawyerId || !body.title || body.title.trim().length < 3) {
      return json({ error: "lawyerId and a title of at least 3 characters are required" }, 400);
    }
    try {
      return json(await createCase({ clientId: client.id, lawyerId: body.lawyerId, title: body.title, description: body.description, practiceArea: body.practiceArea }), 201);
    } catch (err) {
      if (err instanceof NotFoundError) return json({ error: err.message }, 404);
      throw err;
    }
  });
}

export const OPTIONS = preflight;
