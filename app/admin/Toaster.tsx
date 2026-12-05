"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { toastAdded, toastDismissed, useAdminDispatch, useAdminSelector, type Toast } from "./_state/store";

/**
 * Bottom-right toasts for the admin panel, read from the Redux store.
 * Inline actions add toasts directly. Full-page forms (add/edit a lawyer or client, sign in) still redirect
 * with ?toast=success|error&msg=..., which is turned into a toast here and then removed from the address bar
 * without reloading the page.
 */
export default function Toaster() {
  const params = useSearchParams();
  const dispatch = useAdminDispatch();
  const toasts = useAdminSelector((s) => s.toasts);

  const shown = useRef({ key: "", at: 0 });

  useEffect(() => {
    const type = params.get("toast");
    const message = params.get("msg");
    if ((type !== "success" && type !== "error") || !message) return;
    // The router can report the same redirect twice in a row; show its message once.
    const key = type + message;
    if (shown.current.key !== key || Date.now() - shown.current.at > 2000) dispatch(toastAdded(type, message));
    shown.current = { key, at: Date.now() };
    // Remove ?toast=&msg= without a navigation (null state lets Next.js keep its router in sync).
    // After a server-action redirect the router writes the URL once more, so wait a moment.
    const timer = setTimeout(() => {
      const url = new URL(window.location.href);
      url.searchParams.delete("toast");
      url.searchParams.delete("msg");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }, 50);
    return () => clearTimeout(timer);
  }, [params, dispatch]);

  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-[min(360px,calc(100vw-2.5rem))] flex-col gap-3" aria-live="polite">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onClose={() => dispatch(toastDismissed(t.id))} />
      ))}
    </div>
  );
}

function ToastItem({ toast: t, onClose }: { toast: Toast; onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, t.type === "error" ? 6000 : 3500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t.id]);
  return (
    <div
      role={t.type === "error" ? "alert" : "status"}
      className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-4 text-sm shadow-[0_10px_40px_rgba(0,0,0,0.6)] backdrop-blur-md animate-[toast-in_.25s_ease-out] ${
        t.type === "success" ? "border-white/30 bg-white text-black" : "border-red-400/50 bg-red-950/90 text-red-100"
      }`}
    >
      <span className="mt-0.5 font-bold">{t.type === "success" ? "✓" : "!"}</span>
      <p className="flex-1">{t.message}</p>
      <button onClick={onClose} className="opacity-60 hover:opacity-100" aria-label="Dismiss">
        ×
      </button>
    </div>
  );
}
