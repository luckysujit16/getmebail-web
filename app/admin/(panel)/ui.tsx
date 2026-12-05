import Link from "next/link";
import type { Paged } from "@/lib/pagination";

// Small shared pieces for admin pages.
export type Crumb = { label: string; href: string };

/**
 * Page heading with a breadcrumb trail below it: Dashboard › (crumbs…) › this page.
 * Every crumb except the last is a link, so you can step back up. The Dashboard itself has no trail.
 */
export function PageTitle({ title, crumbs = [], children }: { title: string; crumbs?: Crumb[]; children?: React.ReactNode }) {
  const trail: Crumb[] = title === "Dashboard" ? [] : [{ label: "Dashboard", href: "/admin/" }, ...crumbs];
  return (
    <div className="mb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">{title}</h1>
        {children}
      </div>
      {trail.length > 0 && (
        <nav aria-label="Breadcrumb" className="mt-2">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-white/50">
            {trail.map((c) => (
              <li key={c.href} className="flex items-center gap-1.5">
                <Link href={c.href} className="transition hover:text-white hover:underline underline-offset-4">
                  {c.label}
                </Link>
                <span aria-hidden className="text-white/25">›</span>
              </li>
            ))}
            <li aria-current="page" className="max-w-[40ch] truncate text-white/80">{title}</li>
          </ol>
        </nav>
      )}
    </div>
  );
}


export function StatusPill({ status }: { status: string }) {
  const strong = status === "active" || status === "paid" || status === "closed" || status === "new";
  const muted = status === "suspended" || status === "cancelled";
  return (
    <span
      className={`inline-block rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest ${
        strong ? "border-white bg-white text-black" : muted ? "border-white/15 text-white/40" : "border-white/30 text-white/80"
      }`}
    >
      {status.replace("_", " ")}
    </span>
  );
}

export const th = "px-3 py-2 text-left font-mono text-[10px] font-medium uppercase tracking-widest text-white/50";
export const td = "px-3 py-3 align-top";

/** "Showing 6–10 of 13" plus Previous / page numbers / Next. Keeps the current filters in the links. */
export function Pagination({ data, basePath, query }: { data: Paged<unknown>; basePath: string; query: Record<string, string> }) {
  if (data.total === 0) return null;
  const href = (page: number) => {
    const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(query).filter(([, v]) => v)), ...(page > 1 ? { page: String(page) } : {}) });
    const s = qs.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  const from = (data.page - 1) * data.pageSize + 1;
  const to = Math.min(data.total, data.page * data.pageSize);
  // Show at most 7 page numbers around the current one.
  const start = Math.max(1, Math.min(data.page - 3, data.pages - 6));
  const nums = Array.from({ length: Math.min(7, data.pages) }, (_, i) => start + i);
  const btn = "inline-flex h-9 min-w-9 items-center justify-center rounded-lg border px-3 text-sm transition";
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
      <p className="text-xs text-white/50">
        Showing {from}–{to} of {data.total}
      </p>
      {data.pages > 1 && (
        <nav className="flex flex-wrap gap-1.5" aria-label="Pagination">
          {data.page > 1 ? (
            <Link href={href(data.page - 1)} className={`${btn} border-white/15 hover:border-white/60`}>← Prev</Link>
          ) : (
            <span className={`${btn} border-white/5 text-white/25`}>← Prev</span>
          )}
          {nums.map((n) => (
            <Link
              key={n}
              href={href(n)}
              aria-current={n === data.page ? "page" : undefined}
              className={`${btn} ${n === data.page ? "border-white bg-white text-black" : "border-white/15 hover:border-white/60"}`}
            >
              {n}
            </Link>
          ))}
          {data.page < data.pages ? (
            <Link href={href(data.page + 1)} className={`${btn} border-white/15 hover:border-white/60`}>Next →</Link>
          ) : (
            <span className={`${btn} border-white/5 text-white/25`}>Next →</span>
          )}
        </nav>
      )}
    </div>
  );
}
