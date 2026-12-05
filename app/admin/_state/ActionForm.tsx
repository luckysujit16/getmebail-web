"use client";

import { createContext, useContext, useId, type FormHTMLAttributes } from "react";
import type { ActionResult } from "@/lib/actionResult";
import { savingFinished, savingStarted, toastAdded, useAdminDispatch, useAdminSelector } from "./store";

type Props = Omit<FormHTMLAttributes<HTMLFormElement>, "action" | "onSubmit"> & {
  /** A server action that returns { ok, message } instead of redirecting. */
  action: (form: FormData) => Promise<ActionResult>;
  /** Called after the action finishes, e.g. to close a dialog. */
  onDone?: (result: ActionResult) => void;
};

const FormKey = createContext<string>("");

/**
 * A form that saves without leaving the page: it calls the server action, shows the result as a toast
 * (Redux), and the server re-renders the table in place. Typed values stay in the inputs if saving fails.
 */
export default function ActionForm({ action, onDone, children, ...rest }: Props) {
  const key = useId();
  const dispatch = useAdminDispatch();
  const saving = useAdminSelector((s) => !!s.saving[key]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    const data = new FormData(e.currentTarget);
    dispatch(savingStarted(key));
    let result: ActionResult;
    try {
      result = await action(data);
    } catch (err) {
      console.error(err);
      result = { ok: false, message: "Something went wrong. Check your connection and try again." };
    } finally {
      dispatch(savingFinished(key));
    }
    dispatch(toastAdded(result.ok ? "success" : "error", result.message));
    onDone?.(result);
  }

  return (
    <FormKey.Provider value={key}>
      <form {...rest} onSubmit={submit} aria-busy={saving}>
        {children}
      </form>
    </FormKey.Provider>
  );
}

/** Submit button for an ActionForm: disabled with a "Saving…" label while its form is saving. */
export function SubmitButton({ children, savingLabel = "Saving…", className }: { children: React.ReactNode; savingLabel?: string; className?: string }) {
  const key = useContext(FormKey);
  const saving = useAdminSelector((s) => !!s.saving[key]);
  return (
    <button type="submit" disabled={saving} className={`${className ?? ""} disabled:cursor-wait disabled:opacity-50`}>
      {saving ? savingLabel : children}
    </button>
  );
}
