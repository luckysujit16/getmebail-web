import Logo from "./Logo";

/** CSS-only phone showing a preview of the mobile app. */
export default function PhoneMockup() {
  return (
    <div className="relative mx-auto w-[270px]">
      <div className="absolute inset-6 rounded-[3rem] bg-white/25 blur-[70px]" aria-hidden />
      <div className="float relative rounded-[2.75rem] border border-white/30 bg-gradient-to-b from-neutral-800 to-black p-2.5 shadow-[0_0_60px_-10px_rgba(255,255,255,0.4),inset_0_1px_0_rgba(255,255,255,0.4)]">
        <div className="relative overflow-hidden rounded-[2.25rem] border border-white/10 bg-black px-4 pb-6 pt-8">
          <div className="absolute left-1/2 top-2.5 h-5 w-24 -translate-x-1/2 rounded-full bg-neutral-900" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Logo size={22} />
              <span className="font-display text-sm font-bold">GETME<span className="text-white/50">BAIL</span></span>
            </div>
            <span className="h-6 w-6 rounded-full border border-white/20 bg-white/10" />
          </div>
          <p className="mt-5 font-mono text-[9px] uppercase tracking-[0.25em] text-white/50">Your case</p>
          <p className="mt-1 font-display text-lg font-bold leading-tight">Property dispute</p>
          <div className="mt-3 rounded-xl border border-white/15 bg-white/[0.05] p-3">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-white/30 to-white/5 text-[10px] font-bold">VS</span>
              <div className="flex-1">
                <p className="text-xs font-semibold">Vikram Singh</p>
                <p className="text-[10px] text-white/50">Property Lawyer · ★ 4.6</p>
              </div>
              <span className="rounded-full bg-white px-1.5 py-0.5 font-mono text-[8px] font-bold text-black">MATCH</span>
            </div>
          </div>
          <div className="mt-3 rounded-xl border border-white/15 bg-white/[0.05] p-3">
            <p className="font-mono text-[9px] uppercase tracking-widest text-white/50">One-time fee</p>
            <p className="font-display text-2xl font-bold">₹20,000</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-[92%] rounded-full bg-gradient-to-r from-neutral-500 to-white" />
            </div>
            <p className="mt-1.5 text-[9px] text-white/50">Held safely until your lawyer accepts</p>
          </div>
          <div className="mt-3 space-y-1.5">
            {["Case submitted", "Payment secured", "Lawyer reviewing"].map((s, i) => (
              <div key={s} className="flex items-center gap-2 text-[10px]">
                <span className={`h-2 w-2 rounded-full ${i < 2 ? "bg-white shadow-[0_0_8px_#fff]" : "border border-white/40"}`} />
                <span className={i < 2 ? "" : "text-white/50"}>{s}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl bg-white py-2.5 text-center text-xs font-semibold text-black shadow-[0_0_20px_rgba(255,255,255,0.4)]">
            Pay ₹20,000
          </div>
        </div>
      </div>
    </div>
  );
}
