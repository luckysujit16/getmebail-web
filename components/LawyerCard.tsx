import Link from "next/link";
import type { Lawyer } from "@/lib/lawyers";
import { formatMoney } from "@/lib/commission";
import Avatar from "./Avatar";
import TierBadge from "./TierBadge";

export default function LawyerCard({ lawyer, rank }: { lawyer: Lawyer; rank?: number }) {
  return (
    <div className="card card-glow group flex flex-col overflow-hidden p-5">
      <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-white/10 opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-100" />
      <div className="flex items-start gap-4">
        <Avatar name={lawyer.name} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {rank !== undefined && <span className="font-mono text-xs text-white/50">#{String(rank).padStart(2, "0")}</span>}
            <TierBadge commission={lawyer.commission} />
          </div>
          <h3 className="mt-1.5 truncate font-display text-xl font-semibold">{lawyer.name}</h3>
          <p className="text-sm text-white/50">
            {lawyer.title} · {lawyer.city}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {lawyer.practiceAreas.map((a) => (
          <span key={a} className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs text-white/70">
            {a}
          </span>
        ))}
      </div>

      <dl className="mt-5 grid grid-cols-3 rounded-xl border border-white/10 bg-black/40 py-3 text-center text-sm">
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-widest text-white/40">Rating</dt>
          <dd className="mt-0.5 font-semibold">{lawyer.reviews > 0 ? `★ ${lawyer.rating.toFixed(1)}` : "New"}</dd>
        </div>
        <div className="border-x border-white/10">
          <dt className="font-mono text-[10px] uppercase tracking-widest text-white/40">Exp.</dt>
          <dd className="mt-0.5 font-semibold">{lawyer.experience} yrs</dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-widest text-white/40">Fee</dt>
          <dd className="mt-0.5 font-semibold">{formatMoney(lawyer.fee)}</dd>
        </div>
      </dl>

      <div className="mt-5 flex gap-2">
        <Link href={`/lawyers/${lawyer.id}/`} className="btn-outline flex-1 !px-3">Profile</Link>
        <Link href={`/get-the-app/?lawyer=${lawyer.id}`} className="btn-primary flex-1 !px-3">Request in app →</Link>
      </div>
    </div>
  );
}
