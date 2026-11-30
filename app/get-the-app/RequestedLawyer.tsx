"use client";

import { useSearchParams } from "next/navigation";
import Avatar from "@/components/Avatar";
import { getLawyer } from "@/lib/lawyers";
import { formatMoney } from "@/lib/commission";

/** When a visitor arrives from a lawyer's "Request" button, remind them who they picked. */
export default function RequestedLawyer() {
  const id = useSearchParams().get("lawyer");
  const l = id ? getLawyer(id) : undefined;
  if (!l) return null;
  return (
    <div className="card mt-8 flex max-w-md items-center gap-4 p-4">
      <Avatar name={l.name} size="sm" />
      <div className="flex-1">
        <p className="text-sm">
          Request <strong>{l.name}</strong> in the app
        </p>
        <p className="text-xs text-white/50">
          {l.title} · One-time fee {formatMoney(l.fee)}
        </p>
      </div>
    </div>
  );
}
