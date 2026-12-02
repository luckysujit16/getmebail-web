"use client";

import { Children, useRef, useState } from "react";

/**
 * Tabs for long admin forms. Every panel stays in the form (only hidden), so Save sends all fields.
 * If the browser finds a problem in a hidden tab (e.g. an empty required field), that tab opens and the field is shown.
 */
export default function FormTabs({ tabs, children }: { tabs: string[]; children: React.ReactNode }) {
  const panels = Children.toArray(children);
  const [active, setActive] = useState(0);
  const panelRefs = useRef<(HTMLDivElement | null)[]>([]);

  const onInvalid = (e: React.FormEvent<HTMLDivElement>) => {
    const field = e.target as HTMLInputElement;
    const i = panelRefs.current.findIndex((p) => p?.contains(field));
    if (i >= 0 && i !== active) {
      setActive(i);
      requestAnimationFrame(() => {
        field.focus();
        field.reportValidity();
      });
    }
  };

  return (
    <div onInvalidCapture={onInvalid}>
      <div role="tablist" className="mb-5 flex gap-1 border-b border-white/10">
        {tabs.map((t, i) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={i === active}
            onClick={() => setActive(i)}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              i === active ? "border-white text-white" : "border-transparent text-white/50 hover:text-white"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      {panels.map((p, i) => (
        <div key={i} role="tabpanel" ref={(el) => { panelRefs.current[i] = el; }} className={i === active ? "" : "hidden"}>
          {p}
        </div>
      ))}
    </div>
  );
}
