// Server-side helpers for pages. They read MySQL directly and never throw,
// so a page still renders (with no lawyers) if the database is down.
import { findLawyer, listLawyers } from "./data";
import type { Lawyer } from "./lawyers";

export async function getLawyers(): Promise<Lawyer[]> {
  try {
    return await listLawyers();
  } catch (err) {
    console.error("Could not load lawyers from MySQL:", err);
    return [];
  }
}

export async function getLawyerById(id: string): Promise<Lawyer | undefined> {
  try {
    return await findLawyer(id);
  } catch (err) {
    console.error(`Could not load lawyer ${id} from MySQL:`, err);
    return undefined;
  }
}
