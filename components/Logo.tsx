/** GetMeBail mark: a scale-of-justice glyph inside a glowing hexagon. */
import { useId } from "react";

export default function Logo({ size = 32 }: { size?: number }) {
  // Unique gradient id per logo: if two logos share one id and the first is hidden (display:none), the second renders blank.
  const gid = `lb-g-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden className="drop-shadow-[0_0_10px_rgba(255,255,255,0.45)]">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" />
          <stop offset="1" stopColor="#8a8a8a" />
        </linearGradient>
      </defs>
      <path d="M32 3 57 17.5v29L32 61 7 46.5v-29L32 3Z" fill={`url(#${gid})`} />
      <g stroke="#000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        <path d="M32 18v26M24 46h16M19 24h26" />
        <path d="M19 24l-5 10h10l-5-10ZM45 24l-5 10h10l-5-10Z" fill="#000" />
      </g>
    </svg>
  );
}
