"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { ActionResult } from "@/lib/actionResult";
import ActionForm, { SubmitButton } from "../_state/ActionForm";

type Props = { action: (form: FormData) => Promise<ActionResult>; fields: Record<string, string>; title: string; message: string };

/** "Delete" button that opens a confirmation dialog in the site's black-and-white style before submitting. */
export default function DeleteButton({ action, fields, title, message }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-full border border-white/20 px-3 py-1 text-xs text-white/70 transition hover:border-white hover:text-white">
        Delete
      </button>
      {open &&
        createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md" onClick={() => setOpen(false)}>
          <div role="dialog" aria-modal="true" className="card w-full max-w-md !bg-[#0b0b0d] p-6 shadow-[0_0_60px_rgba(255,255,255,0.08)]" onClick={(e) => e.stopPropagation()}>
            <p className="eyebrow">Confirm delete</p>
            <h2 className="mt-2 font-display text-2xl font-bold">{title}</h2>
            <p className="mt-2 text-sm text-white/60">{message}</p>
            <ActionForm action={action} onDone={(r) => r.ok && setOpen(false)} className="mt-6 flex justify-end gap-3">
              {Object.entries(fields).map(([k, v]) => (
                <input key={k} type="hidden" name={k} value={v} />
              ))}
              <button type="button" onClick={() => setOpen(false)} className="btn-outline" autoFocus>
                Cancel
              </button>
              <SubmitButton className="btn-primary" savingLabel="Deleting…">Delete</SubmitButton>
            </ActionForm>
          </div>
        </div>,
          // Rendered at the end of <body> so the table's scroll box can't clip it.
          document.body,
        )}
    </>
  );
}

