"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Adds the `in` class to any `.reveal` element when it scrolls into view.
 * Also picks up `.reveal` elements added after the page first renders (data loading in, hot reload),
 * so a section can never stay invisible.
 */
export default function RevealObserver() {
  const pathname = usePathname();
  useEffect(() => {
    document.documentElement.classList.add("reveal-ready");
    const show = (e: Element) => e.classList.add("in");
    if (!("IntersectionObserver" in window)) {
      document.querySelectorAll(".reveal").forEach(show);
      return;
    }
    // Threshold 0 (any pixel visible) so very tall sections still reveal.
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            show(e.target);
            io.unobserve(e.target);
          }
        }),
      { threshold: 0, rootMargin: "0px 0px -40px 0px" },
    );
    const watch = (root: ParentNode) => root.querySelectorAll<HTMLElement>(".reveal:not(.in)").forEach((e) => io.observe(e));
    watch(document);
    const mo = new MutationObserver((muts) =>
      muts.forEach((m) =>
        m.addedNodes.forEach((n) => {
          if (!(n instanceof HTMLElement)) return;
          if (n.matches(".reveal:not(.in)")) io.observe(n);
          watch(n);
        }),
      ),
    );
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);
  return null;
}
