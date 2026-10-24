"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/app/actions";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
  { href: "/kalender", label: "Kalender", icon: "calendar_today" },
  { href: "/projekter", label: "Projekter", icon: "architecture" },
  { href: "/medarbejdere", label: "Medarbejdere", icon: "group" },
  { href: "/timer", label: "Timer", icon: "schedule" },
  { href: "/materialer", label: "Materialer", icon: "inventory_2" },
  { href: "/beskeder", label: "Beskeder", icon: "chat" },
];

const FOOTER_ITEMS = [{ href: "/indstillinger", label: "Indstillinger", icon: "settings" }];

function navLinkClasses(isActive: boolean) {
  return isActive
    ? "flex items-center gap-3 px-3 py-2.5 rounded-lg bg-surface-container text-primary font-bold transition-transform scale-[0.98]"
    : "flex items-center gap-3 px-3 py-2.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors";
}

export function Sidebar({
  hasUnreadMessages = false,
  open = false,
  onClose,
}: {
  hasUnreadMessages?: boolean;
  open?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-black/40 z-30 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <nav
        className={`fixed left-0 top-0 h-full w-64 bg-surface shadow-sm flex flex-col p-base z-40 transition-transform duration-200 lg:translate-x-0 lg:z-20 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-4 py-6 mb-4 flex items-center justify-between gap-2">
          <Link href="/dashboard" onClick={onClose} className="min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.svg" alt="Normann & Hansen" className="h-10 lg:h-14 w-auto min-w-0" />
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Luk menu"
            className="lg:hidden shrink-0 p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <div className="px-4 mb-6">
          <Link
            href="/projekter"
            onClick={onClose}
            className="w-full bg-primary hover:bg-on-primary-fixed-variant text-on-primary font-body-md text-body-md font-medium py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            Nyt Projekt
          </Link>
        </div>
        <ul className="flex-1 overflow-y-auto flex flex-col gap-1 px-2">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link href={item.href} onClick={onClose} className={navLinkClasses(isActive)}>
                  <span className="material-symbols-outlined">{item.icon}</span>
                  <span className="font-body-md text-body-md font-medium">{item.label}</span>
                  {item.href === "/beskeder" && hasUnreadMessages && (
                    <span className="w-2 h-2 rounded-full bg-error ml-auto" aria-label="Ulæste beskeder" />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto px-2 pb-4 pt-4 border-t border-outline-variant flex flex-col gap-1">
          {FOOTER_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link key={item.href} href={item.href} onClick={onClose} className={navLinkClasses(isActive)}>
                <span className="material-symbols-outlined">{item.icon}</span>
                <span className="font-body-md text-body-md font-medium">{item.label}</span>
              </Link>
            );
          })}
          <form action={signOutAction}>
            <button type="submit" className={`w-full ${navLinkClasses(false)}`}>
              <span className="material-symbols-outlined">logout</span>
              <span className="font-body-md text-body-md font-medium">Log ud</span>
            </button>
          </form>
        </div>
      </nav>
    </>
  );
}
