import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/adminAuth";
import { logout } from "../actions";
import Toaster from "../Toaster";
import AdminSidebar from "./AdminSidebar";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <AdminSidebar logout={logout} />
      <main className="min-w-0 flex-1 p-5 md:p-10">{children}</main>
      <Suspense fallback={null}>
        <Toaster />
      </Suspense>
    </div>
  );
}
