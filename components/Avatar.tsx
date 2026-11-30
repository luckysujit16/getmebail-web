import { initials } from "@/lib/lawyers";

export default function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const cls = size === "lg" ? "h-24 w-24 text-3xl" : size === "sm" ? "h-10 w-10 text-sm" : "h-14 w-14 text-lg";
  return (
    <div
      className={`${cls} relative grid shrink-0 place-items-center rounded-2xl border border-white/20 bg-gradient-to-br from-white/20 to-white/[0.02] font-display font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_0_24px_-6px_rgba(255,255,255,0.35)]`}
      aria-hidden
    >
      {initials(name)}
    </div>
  );
}
