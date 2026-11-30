import { APP_RELEASED, APP_STORE_URL, PLAY_STORE_URL } from "@/lib/app";

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden>
      <path d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.9-3-.8-1.5 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.8ZM14.1 5.8c.6-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.2 1.8-1 2.9 1 .1 2.1-.5 2.8-1.3Z" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M5 3.5v17a.8.8 0 0 0 1.2.7l14-8.5a.8.8 0 0 0 0-1.4l-14-8.5A.8.8 0 0 0 5 3.5Z" strokeLinejoin="round" />
      <path d="M5.3 3.3 15 13M5.3 20.7 15 11" />
    </svg>
  );
}

export default function StoreButtons({ className = "" }: { className?: string }) {
  const stores = [
    { href: APP_STORE_URL, small: "Download on the", big: "App Store", icon: <AppleIcon /> },
    { href: PLAY_STORE_URL, small: "Get it on", big: "Google Play", icon: <PlayIcon /> },
  ];
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      {stores.map((s) => (
        <a
          key={s.big}
          href={s.href}
          aria-disabled={!APP_RELEASED}
          className="group flex items-center gap-3 rounded-xl border border-white/25 bg-white/[0.04] px-4 py-2.5 backdrop-blur transition-all hover:border-white hover:bg-white hover:text-black hover:shadow-[0_0_30px_rgba(255,255,255,0.4)]"
        >
          {s.icon}
          <span className="leading-tight">
            <span className="block text-[10px] uppercase tracking-wider opacity-70">{s.small}</span>
            <span className="block font-display text-lg font-semibold">{s.big}</span>
          </span>
        </a>
      ))}
      {!APP_RELEASED && <span className="chip"><span className="pulse-dot" /> Coming soon</span>}
    </div>
  );
}
