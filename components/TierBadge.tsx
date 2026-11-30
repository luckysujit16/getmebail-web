import { tierFor } from "@/lib/commission";

export default function TierBadge({ commission }: { commission: number }) {
  const tier = tierFor(commission);
  const filled = tier.name === "Premier" || tier.name === "Featured";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest ${
        filled
          ? "border-white bg-white text-black shadow-[0_0_14px_rgba(255,255,255,0.45)]"
          : "border-white/25 bg-white/5 text-white/80"
      }`}
      title={tier.description}
    >
      {tier.name === "Premier" ? "◆ " : tier.name === "Featured" ? "◇ " : ""}
      {tier.name}
    </span>
  );
}
