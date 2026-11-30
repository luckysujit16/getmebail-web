import Logo from "./Logo";

const CHIPS = [
  { label: "Verified lawyers", pos: "left-0 top-[14%]", delay: "0s" },
  { label: "One-time fee", pos: "right-0 top-[26%]", delay: "1.2s" },
  { label: "5% min service charge", pos: "left-[2%] bottom-[22%]", delay: "0.6s" },
  { label: "Escrow protected", pos: "right-[4%] bottom-[10%]", delay: "1.8s" },
];

export default function HeroVisual() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[460px]">
      {/* glow */}
      <div className="absolute inset-[18%] rounded-full bg-white/20 blur-[80px]" />
      {/* rings */}
      <svg viewBox="0 0 400 400" className="spin-slow absolute inset-0 h-full w-full" aria-hidden>
        <circle cx="200" cy="200" r="185" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" strokeDasharray="10 14" />
      </svg>
      <svg viewBox="0 0 400 400" className="spin-rev absolute inset-0 h-full w-full" aria-hidden>
        <polygon
          points="200,40 338,120 338,280 200,360 62,280 62,120"
          fill="none"
          stroke="rgba(255,255,255,0.25)"
          strokeWidth="1"
        />
        <circle cx="338" cy="120" r="4" fill="#fff" />
        <circle cx="62" cy="280" r="3" fill="#fff" />
      </svg>
      <div className="absolute inset-[30%] rounded-full border border-white/10" />
      <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full" aria-hidden>
        <ellipse cx="200" cy="200" rx="150" ry="46" fill="none" stroke="rgba(255,255,255,0.18)" />
      </svg>
      {/* core */}
      <div className="float absolute inset-0 grid place-items-center">
        <div className="grid h-36 w-36 place-items-center rounded-[2rem] border border-white/30 bg-gradient-to-br from-white/25 to-white/[0.03] shadow-[0_0_80px_rgba(255,255,255,0.35),inset_0_1px_0_rgba(255,255,255,0.5)] backdrop-blur-md">
          <Logo size={84} />
        </div>
      </div>
      {/* chips */}
      {CHIPS.map((c) => (
        <span key={c.label} className={`chip float-slow absolute ${c.pos} bg-black/60`} style={{ animationDelay: c.delay }}>
          <span className="pulse-dot" /> {c.label}
        </span>
      ))}
    </div>
  );
}
