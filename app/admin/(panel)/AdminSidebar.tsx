"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import Logo from "@/components/Logo";
import { useNewRequests } from "./useNewRequests";

const ICONS = {
  dashboard: "M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z",
  lawyers: "M12 3v18M7 21h10M4 7h16M4 7l-2.5 5h5L4 7Zm16 0-2.5 5h5L20 7Z",
  clients: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm13 9v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8",
  cases: "M4 7h16v12H4V7Zm5 0V5h6v2M4 12h16",
  enquiries: "M4 5h16v11H8l-4 4V5Zm4 4h8M8 12h5",
  progress: "M4 19h16M6 16V9m6 7V5m6 11v-4",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14.5 2h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z",
  reviews: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.5Z",
  site: "M14 4h6v6M20 4l-9 9M18 14v5H5V6h5",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  collapse: "M15 6l-6 6 6 6",
  menu: "M4 6h16M4 12h16M4 18h16",
};

function Icon({ d, className = "" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={`h-5 w-5 shrink-0 ${className}`} aria-hidden>
      <path d={d} />
    </svg>
  );
}

const NAV = [
  { href: "/admin/", label: "Dashboard", icon: ICONS.dashboard },
  { href: "/admin/lawyers/", label: "Lawyers", icon: ICONS.lawyers },
  { href: "/admin/enquiries/", label: "Case requests", icon: ICONS.enquiries },
  { href: "/admin/case-progress/", label: "Case progress", icon: ICONS.progress },
  { href: "/admin/clients/", label: "Clients", icon: ICONS.clients },
  { href: "/admin/cases/", label: "Cases", icon: ICONS.cases },
  { href: "/admin/reviews/", label: "Reviews", icon: ICONS.reviews },
  { href: "/admin/settings/", label: "Settings", icon: ICONS.settings },
];

const KEY = "gmb-admin-sidebar-collapsed";

/** Admin side panel. Desktop: collapses to an icon rail (remembered in this browser). Mobile: slides in from the menu button. */
export default function AdminSidebar({ logout }: { logout: () => Promise<void> }) {
  const path = usePathname() ?? "";
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const fresh = useNewRequests();

  useEffect(() => setCollapsed(localStorage.getItem(KEY) === "1"), []);
  useEffect(() => setMobileOpen(false), [path]);

  const toggle = () =>
    setCollapsed((c) => {
      localStorage.setItem(KEY, c ? "0" : "1");
      return !c;
    });

  const isActive = (href: string) => (href === "/admin/" ? path === "/admin" || path === "/admin/" : path.startsWith(href.slice(0, -1)));
  const item = "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition";
  const label = collapsed ? "md:hidden" : "";

  return (
    <>
      {/* Mobile top bar */}
      <div className="flex items-center justify-between border-b border-white/10 p-4 md:hidden">
        <Link href="/admin/" className="flex items-center gap-2.5">
          <Logo size={24} />
          <span className="font-display font-bold">GETME<span className="text-white/50">BAIL</span></span>
        </Link>
        <button onClick={() => setMobileOpen(true)} className="rounded-lg border border-white/15 p-2" aria-label="Open menu">
          <Icon d={ICONS.menu} />
        </button>
      </div>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/70 md:hidden" onClick={() => setMobileOpen(false)} aria-hidden />}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-white/10 bg-black p-4 transition-all duration-300
          ${mobileOpen ? "translate-x-0" : "-translate-x-full"}
          md:sticky md:top-0 md:h-screen md:translate-x-0 ${collapsed ? "md:w-[72px]" : "md:w-60"}`}
      >
        {/* Collapse / expand tab on the panel's right edge (desktop only) */}
        <button
          onClick={toggle}
          className="absolute -right-3.5 top-9 z-10 hidden h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-black text-white/70 shadow-[0_0_12px_rgba(255,255,255,0.15)] transition hover:border-white hover:text-white md:flex"
          aria-label={collapsed ? "Expand side panel" : "Collapse side panel"}
          title={collapsed ? "Expand" : "Collapse"}
        >
          <Icon d={ICONS.collapse} className={`!h-4 !w-4 transition-transform ${collapsed ? "rotate-180" : ""}`} />
        </button>

        <div className={`flex items-center ${collapsed ? "md:justify-center" : "justify-between"}`}>
          <Link href="/admin/" className="flex items-center gap-2.5 overflow-hidden" title="Dashboard">
            <Logo size={26} />
            <span className={`whitespace-nowrap font-display font-bold ${label}`}>GETME<span className="text-white/50">BAIL</span></span>
          </Link>
        </div>
        <p className={`eyebrow mt-1 pl-0.5 text-[10px] ${label}`}>Admin panel</p>

        <nav className="mt-6 flex flex-col gap-1">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              title={collapsed ? n.label : undefined}
              className={`${item} ${collapsed ? "md:justify-center md:px-0" : ""} ${isActive(n.href) ? "bg-white text-black" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
            >
              <span className="relative">
                <Icon d={n.icon} />
                {n.href === "/admin/enquiries/" && fresh > 0 && collapsed && (
                  <span className="absolute -right-1.5 -top-1.5 hidden h-2.5 w-2.5 rounded-full bg-red-500 md:block" aria-hidden />
                )}
              </span>
              <span className={`${label} flex-1`}>{n.label}</span>
              {n.href === "/admin/enquiries/" && fresh > 0 && (
                <span
                  className={`${label} rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white`}
                  title={`${fresh} paid request${fresh === 1 ? "" : "s"} waiting for a call`}
                >
                  {fresh}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-1 border-t border-white/10 pt-4">
          <Link
            href="/"
            target="_blank"
            title={collapsed ? "View website" : undefined}
            className={`${item} text-white/70 hover:bg-white/10 hover:text-white ${collapsed ? "md:justify-center md:px-0" : ""}`}
          >
            <Icon d={ICONS.site} />
            <span className={label}>View website</span>
          </Link>
          <form action={logout}>
            <button
              title={collapsed ? "Sign out" : undefined}
              className={`${item} w-full text-white/70 hover:bg-white/10 hover:text-white ${collapsed ? "md:justify-center md:px-0" : ""}`}
            >
              <Icon d={ICONS.logout} />
              <span className={label}>Sign out</span>
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
