"use client";

import { useEffect, useState } from "react";
import Logo from "./Logo";

/** Short futuristic intro shown once per browser session. */
export default function BootScreen() {
  const [show, setShow] = useState(false);
  const [fade, setFade] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem("getmebail.booted")) return;
    sessionStorage.setItem("getmebail.booted", "1");
    setShow(true);
    const t1 = setTimeout(() => setFade(true), 1300);
    const t2 = setTimeout(() => setShow(false), 1800);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  if (!show) return null;
  return (
    <div
      className={`fixed inset-0 z-[100] grid place-items-center bg-black transition-opacity duration-500 ${
        fade ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.12),transparent_60%)]" />
      <div className="relative flex flex-col items-center">
        <Logo size={64} />
        <p className="mt-6 font-mono text-xs font-semibold uppercase tracking-[0.4em]">Initializing GetMeBail</p>
        <div className="mt-4 h-px w-48 overflow-hidden bg-white/15">
          <div className="boot-bar h-full bg-white shadow-[0_0_12px_#fff]" />
        </div>
        <p className="mt-4 font-mono text-[11px] text-white/50">› verifying lawyers · securing payments</p>
      </div>
    </div>
  );
}
