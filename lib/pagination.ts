/** Rows per page in the admin tables. Set ADMIN_PAGE_SIZE in .env.local (default 5). */
export function pageSize() {
  const n = Number(process.env.ADMIN_PAGE_SIZE);
  return Number.isInteger(n) && n > 0 && n <= 200 ? n : 5;
}

/** Turns ?page= into a safe 1-based page number. */
export function pageParam(v: string | undefined) {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export type Paged<T> = { rows: T[]; total: number; page: number; pageSize: number; pages: number };
