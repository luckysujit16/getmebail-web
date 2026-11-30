import Link from "next/link";
import Logo from "./Logo";

export default function Footer() {
  return (
    <footer className="relative mt-32 overflow-hidden border-t border-white/10">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent" />
      <div className="container-x grid gap-10 py-16 md:grid-cols-4">
        <div className="md:col-span-2">
          <div className="flex items-center gap-2.5">
            <Logo size={30} />
            <span className="font-display text-lg font-bold">LEX<span className="text-white/50">BRIDGE</span></span>
          </div>
          <p className="mt-4 max-w-sm text-sm text-white/60">
            One platform between clients and lawyers. Pay one fixed fee per case. Lawyers get paid through us, with a
            transparent aggregator service charge starting at 5%.
          </p>
          <span className="chip mt-6"><span className="pulse-dot" /> All systems operational</span>
        </div>
        <div>
          <p className="eyebrow">Clients</p>
          <ul className="mt-4 space-y-2 text-sm text-white/70">
            <li><Link href="/lawyers/" className="hover:text-white">Find a lawyer</Link></li>
            <li><Link href="/get-the-app/" className="hover:text-white">Get the app</Link></li>
            <li><Link href="/how-it-works/" className="hover:text-white">How it works</Link></li>
          </ul>
        </div>
        <div>
          <p className="eyebrow">Lawyers</p>
          <ul className="mt-4 space-y-2 text-sm text-white/70">
            <li><Link href="/for-lawyers/" className="hover:text-white">Join as a lawyer</Link></li>
            <li><Link href="/get-the-app/" className="hover:text-white">Lawyer app</Link></li>
            <li><Link href="/pricing/" className="hover:text-white">Aggregator service charge &amp; payouts</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-x flex flex-col justify-between gap-2 py-6 font-mono text-[11px] text-white/40 sm:flex-row">
          <p>© {new Date().getFullYear()} LexBridge · Demo website with sample data</p>
          <p>A marketplace, not a law firm. No legal advice is given by the platform.</p>
        </div>
      </div>
      <p aria-hidden className="pointer-events-none select-none text-center font-display text-[18vw] font-bold leading-none tracking-tighter text-white/[0.03]">
        LEXBRIDGE
      </p>
    </footer>
  );
}
