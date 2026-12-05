"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

type Select = { name: string; label: string; options: [value: string, label: string][]; className?: string };
type Props = { search?: { placeholder: string }; selects: Select[] };

/**
 * Admin list filters that apply as you type or pick, without a Filter button.
 * Updates the address bar (?q=…&status=…), so the server sends the filtered list and links stay shareable.
 * Other query params (e.g. ?lawyer=) are kept; the page number resets to 1.
 */
export default function LiveFilters({ search, selects }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const apply = (changes: Record<string, string>) => {
    // Read the live address bar, not the last render, so quick changes (pick a status, then clear search) all stick.
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("page");
    const qs = next.toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  // Wait until typing pauses briefly before searching.
  const onType = (value: string) => {
    setQ(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => apply({ q: value.trim() }), 250);
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <form className="mb-6 flex flex-wrap items-center gap-3" role="search" onSubmit={(e) => e.preventDefault()}>
      {search && (
        <div className="relative">
          <input
            type="search"
            value={q}
            onChange={(e) => onType(e.target.value)}
            placeholder={search.placeholder}
            aria-label={search.placeholder}
            autoComplete="off"
            spellCheck={false}
            className="input !w-72 pr-9"
          />
          {q && (
            <button
              type="button"
              onClick={() => onType("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>
      )}
      {selects.map((s) => (
        <select
          key={s.name}
          aria-label={s.label}
          defaultValue={params.get(s.name) ?? ""}
          onChange={(e) => apply({ [s.name]: e.target.value })}
          className={`input ${s.className ?? "!w-44"}`}
        >
          {s.options.map(([v, label]) => (
            <option key={v} value={v}>{label}</option>
          ))}
        </select>
      ))}
      <span className={`text-xs text-white/50 transition-opacity ${pending ? "opacity-100" : "opacity-0"}`} aria-live="polite">
        {pending ? "Searching…" : ""}
      </span>
    </form>
  );
}
