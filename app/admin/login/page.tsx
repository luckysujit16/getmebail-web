import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Logo from "@/components/Logo";
import { adminConfigured, isAdmin } from "@/lib/adminAuth";
import { Suspense } from "react";
import { login } from "../actions";
import Toaster from "../Toaster";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false, follow: false } };

export default async function AdminLogin() {
  if (await isAdmin()) redirect("/admin/");
  return (
    <main className="grid flex-1 place-items-center px-5 py-20">
      <form action={login} className="card w-full max-w-sm space-y-5 p-8">
        <div className="flex items-center gap-2.5">
          <Logo size={28} />
          <span className="font-display text-lg font-bold">
            GETME<span className="text-white/50">BAIL</span> <span className="text-white/40">ADMIN</span>
          </span>
        </div>
        {!adminConfigured() && (
          <p className="rounded-lg border border-white/20 p-3 text-xs text-white/70">
            Admin isn&apos;t set up. Add ADMIN_USERNAME, ADMIN_PASSWORD and ADMIN_SECRET (16+ characters) to .env.local and restart.
          </p>
        )}
        <div>
          <label className="label" htmlFor="username">Username</label>
          <input id="username" name="username" className="input" autoComplete="username" required />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" className="input" autoComplete="current-password" required />
        </div>
        <button className="btn-primary w-full">Sign in</button>
      </form>
      <Suspense fallback={null}>
        <Toaster />
      </Suspense>
    </main>
  );
}
