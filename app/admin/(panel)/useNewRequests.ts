"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toastAdded, useAdminDispatch } from "../_state/store";

const SEEN_KEY = "gmb-admin-last-paid-request";
const EVERY_MS = 30_000;

/**
 * Checks every 30 seconds (and when the tab regains focus) for case requests whose consultation fee was just paid.
 * Returns how many paid requests are still "new" (for the badge). When a newer one arrives, shows a toast,
 * a desktop notification if the browser allows it, and refreshes the page data.
 */
export function useNewRequests(): number {
  const dispatch = useAdminDispatch();
  const router = useRouter();
  const [fresh, setFresh] = useState(0);

  useEffect(() => {
    let alive = true;
    const check = async () => {
      try {
        const res = await fetch("/admin/new-requests/", { cache: "no-store" });
        if (!res.ok || !alive) return;
        const { fresh, latestPaidId } = (await res.json()) as { fresh: number; latestPaidId: number };
        setFresh(fresh);
        const seen = Number(localStorage.getItem(SEEN_KEY) ?? 0);
        if (latestPaidId > seen) {
          localStorage.setItem(SEEN_KEY, String(latestPaidId));
          if (seen > 0) {
            const msg = `New case request #${latestPaidId}: consultation fee paid. Call the client.`;
            dispatch(toastAdded("success", msg));
            if ("Notification" in window && Notification.permission === "granted") new Notification("GetMeBail admin", { body: msg });
            router.refresh();
          }
        }
      } catch {
        // offline or server restarting; try again next time
      }
    };
    void check();
    if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission().catch(() => {});
    const timer = setInterval(check, EVERY_MS);
    window.addEventListener("focus", check);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("focus", check);
    };
  }, [dispatch, router]);

  return fresh;
}
