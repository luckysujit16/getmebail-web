"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

type Toast = { id: number; type: "success" | "error"; message: string };

/**
 * Bottom-right toasts for the admin panel. Server actions redirect with ?toast=success|error&msg=...,
 * this shows the message and then removes those two params from the address bar.
 */
export default function Toaster() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const type = params.get("toast");
    const message = params.get("msg");
    if ((type !== "success" && type !== "error") || !message) return;
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, type, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), type === "error" ? 6000 : 3500);

    const rest = new URLSearchParams(params.toString());
    rest.delete("toast");
    rest.delete("msg");
    const qs = rest.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [params, pathname, router]);

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-[min(360px,calc(100vw-2.5rem))] flex-col gap-3" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.type === "error" ? "alert" : "status"}
          className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-4 text-sm shadow-[0_10px_40px_rgba(0,0,0,0.6)] backdrop-blur-md animate-[toast-in_.25s_ease-out] ${
            t.type === "success" ? "border-white/30 bg-white text-black" : "border-red-400/50 bg-red-950/90 text-red-100"
          }`}
        >
          <span className="mt-0.5 font-bold">{t.type === "success" ? "✓" : "!"}</span>
          <p className="flex-1">{t.message}</p>
          <button
            onClick={() => setToasts((all) => all.filter((x) => x.id !== t.id))}
            className="opacity-60 hover:opacity-100"
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
