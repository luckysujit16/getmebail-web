"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import LawyerCard from "@/components/LawyerCard";
import { PRACTICE_AREAS, rankedLawyers, type Lawyer } from "@/lib/lawyers";

type Sort = "recommended" | "rating" | "fee-low" | "fee-high" | "experience";

export default function LawyerDirectory({ lawyers }: { lawyers: Lawyer[] }) {
  const feeCap = Math.max(50000, ...lawyers.map((l) => Math.ceil(l.fee / 1000) * 1000));
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  const [area, setArea] = useState<string>(params.get("area") ?? "All");
  const [city, setCity] = useState("All");
  const [sort, setSort] = useState<Sort>("recommended");
  const [maxFee, setMaxFee] = useState(feeCap);

  const cities = useMemo(() => ["All", ...Array.from(new Set(lawyers.map((l) => l.city))).sort()], [lawyers]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = lawyers.filter(
      (l) =>
        (area === "All" || l.practiceAreas.includes(area)) &&
        (city === "All" || l.city === city) &&
        l.fee <= maxFee &&
        (!q || [l.name, l.title, l.city, ...l.practiceAreas].join(" ").toLowerCase().includes(q)),
    );
    switch (sort) {
      case "rating":
        list = [...list].sort((a, b) => b.rating - a.rating);
        break;
      case "fee-low":
        list = [...list].sort((a, b) => a.fee - b.fee);
        break;
      case "fee-high":
        list = [...list].sort((a, b) => b.fee - a.fee);
        break;
      case "experience":
        list = [...list].sort((a, b) => b.experience - a.experience);
        break;
      default:
        list = rankedLawyers(list);
    }
    return list;
  }, [lawyers, query, area, city, sort, maxFee]);

  return (
    <section className="container-x grid gap-10 py-12 lg:grid-cols-[260px_1fr]">
      <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
        <div>
          <label className="label" htmlFor="q">Search</label>
          <input id="q" className="input" placeholder="Name, city, area…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="area">Practice area</label>
          <select id="area" className="input" value={area} onChange={(e) => setArea(e.target.value)}>
            <option>All</option>
            {PRACTICE_AREAS.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="city">City</label>
          <select id="city" className="input" value={city} onChange={(e) => setCity(e.target.value)}>
            {cities.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="fee">Max case fee: ₹{maxFee.toLocaleString("en-IN")}</label>
          <input id="fee" type="range" min={10000} max={feeCap} step={1000} value={maxFee} onChange={(e) => setMaxFee(Number(e.target.value))} className="w-full" />
        </div>
        <button
          className="btn-outline w-full"
          onClick={() => {
            setQuery("");
            setArea("All");
            setCity("All");
            setMaxFee(feeCap);
            setSort("recommended");
          }}
        >
          Reset filters
        </button>
      </aside>

      <div>
        <div className="flex flex-col justify-between gap-4 border-b border-white/15 pb-4 sm:flex-row sm:items-center">
          <p className="text-sm">
            <strong>{results.length}</strong> lawyer{results.length === 1 ? "" : "s"} found
          </p>
          <div className="flex items-center gap-2">
            <label htmlFor="sort" className="text-xs font-semibold uppercase tracking-widest">Sort</label>
            <select id="sort" className="input !w-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              <option value="recommended">Recommended</option>
              <option value="rating">Highest rated</option>
              <option value="experience">Most experienced</option>
              <option value="fee-low">Fee: low to high</option>
              <option value="fee-high">Fee: high to low</option>
            </select>
          </div>
        </div>

        {results.length === 0 ? (
          <div className="mt-10 border border-dashed border-white/15 p-12 text-center">
            <p className="font-display text-2xl">No lawyers match these filters.</p>
            <p className="mt-2 text-sm text-white/60">Try a different practice area or raise the maximum fee.</p>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            {results.map((l, i) => (
              <LawyerCard key={l.id} lawyer={l} rank={sort === "recommended" ? i + 1 : undefined} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
