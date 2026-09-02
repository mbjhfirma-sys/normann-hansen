"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/actions";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/kalender", label: "Kalender", icon: "calendar_month" },
  { href: "/projekter", label: "Projekter", icon: "construction" },
  { href: "/medarbejdere", label: "Medarbejdere", icon: "group" },
  { href: "/timer", label: "Timer", icon: "timer" },
];

const FOOTER_ITEMS = [{ href: "/indstillinger", label: "Indstillinger", icon: "settings" }];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <nav className="fixed left-0 top-0 h-full w-64 bg-surface-container-low shadow-sm flex flex-col py-base z-20">
      <div className="px-container-padding py-base flex items-center space-x-3 mb-6">
        <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-on-primary font-bold text-xl">
          N
        </div>
        <div>
          <h1 className="font-title-lg text-title-lg font-bold text-on-surface">Normann &amp; Hansen</h1>
          <p className="font-label-md text-label-md text-on-surface-variant">Tømrerfirma</p>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        <ul className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={
                    isActive
                      ? "flex items-center px-container-padding py-3 text-primary font-bold border-r-4 border-primary bg-surface-container"
                      : "flex items-center px-container-padding py-3 text-on-surface-variant hover:bg-surface-container-high transition-colors duration-200"
                  }
                >
                  <span className="material-symbols-outlined mr-3">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="mt-auto pt-2 border-t border-surface-variant">
        <ul className="space-y-1">
          {FOOTER_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={
                    isActive
                      ? "flex items-center px-container-padding py-3 text-primary font-bold border-r-4 border-primary bg-surface-container"
                      : "flex items-center px-container-padding py-3 text-on-surface-variant hover:bg-surface-container-high transition-colors duration-200"
                  }
                >
                  <span className="material-symbols-outlined mr-3">{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
        <form action={signOutAction}>
          <button
            type="submit"
            className="w-full flex items-center px-container-padding py-3 text-on-surface-variant hover:bg-surface-container-high transition-colors duration-200"
          >
            <span className="material-symbols-outlined mr-3">logout</span>
            <span>Log ud</span>
          </button>
        </form>
      </div>
    </nav>
  );
}
