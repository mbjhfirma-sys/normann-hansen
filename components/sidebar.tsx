"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { signOutAction } from "@/app/actions";
import { Avatar } from "@/components/ui/avatar";

const NAV_GROUPS = [
  {
    label: "Overblik",
    items: [{ href: "/dashboard", label: "Dashboard", icon: "dashboard" }],
  },
  {
    label: "Arbejde",
    items: [
      { href: "/kalender", label: "Kalender", icon: "calendar_today" },
      { href: "/projekter", label: "Projekter", icon: "architecture" },
      { href: "/timer", label: "Timer", icon: "schedule" },
      { href: "/materialer", label: "Materialer", icon: "inventory_2" },
    ],
  },
  {
    label: "Team",
    items: [
      { href: "/medarbejdere", label: "Medarbejdere", icon: "group" },
      { href: "/beskeder", label: "Beskeder", icon: "chat" },
    ],
  },
];

const FOOTER_ITEMS = [{ href: "/indstillinger", label: "Indstillinger", icon: "settings" }];

function navLinkClasses(isActive: boolean) {
  return isActive
    ? "flex items-center gap-3 px-3 py-2.5 rounded-lg text-primary font-bold transition-transform"
    : "flex items-center gap-3 px-3 py-2.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors";
}

export function Sidebar({
  hasUnreadMessages = false,
  open = false,
  onClose,
  collapsed = false,
  onToggleCollapse,
  userName,
}: {
  hasUnreadMessages?: boolean;
  open?: boolean;
  onClose?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  userName: string;
}) {
  const pathname = usePathname();
  const navListRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const container = navListRef.current;
    const pill = pillRef.current;
    if (!container || !pill) return;
    const active = container.querySelector<HTMLElement>('[aria-current="page"]');
    if (!active) {
      pill.style.opacity = "0";
      return;
    }
    const containerRect = container.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    pill.style.transform = `translateY(${activeRect.top - containerRect.top}px)`;
    pill.style.height = `${activeRect.height}px`;
    pill.style.opacity = "1";
  }, [pathname, collapsed]);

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
        aria-label="Primær navigation"
        className={`fixed left-0 top-0 h-full w-64 bg-surface shadow-sm flex flex-col p-base z-40 transition-[width,transform] duration-300 lg:translate-x-0 lg:z-20 ${
          open ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "lg:w-20" : "lg:w-64"}`}
      >
        <div className="px-4 py-6 mb-4 flex items-center justify-between gap-2">
          <Link href="/dashboard" onClick={onClose} className="min-w-0">
            <div className={`overflow-hidden transition-all duration-300 ${collapsed ? "lg:w-12" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.svg" alt="Normann & Hansen" className="h-10 lg:h-14 w-auto max-w-none" />
            </div>
          </Link>
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Fold sidebar ud" : "Fold sidebar sammen"}
            className="hidden lg:flex shrink-0 p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container"
          >
            <svg
              className={`w-4 h-4 transition-transform ${collapsed ? "rotate-180" : ""}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
            >
              <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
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
            aria-label="Nyt Projekt"
            className={`w-full bg-primary hover:bg-on-primary-fixed-variant text-on-primary font-body-md text-body-md font-medium py-2 px-4 rounded-lg shadow-sm transition-colors flex items-center justify-center gap-2 ${
              collapsed ? "lg:justify-center lg:px-0" : ""
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
            <span className={collapsed ? "lg:hidden" : ""}>Nyt Projekt</span>
          </Link>
        </div>
        <div ref={navListRef} className="relative flex-1 overflow-y-auto [overflow-x:hidden] flex flex-col gap-1 px-2">
          <div
            ref={pillRef}
            style={{ opacity: 0 }}
            className="absolute left-2 right-2 rounded-lg bg-surface-container -z-10 transition-[transform,height] duration-300"
          />
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div
                className={`px-3 pt-4 pb-1 font-label-md text-[11px] font-bold text-on-surface-variant uppercase tracking-wide ${
                  collapsed ? "lg:hidden" : ""
                }`}
              >
                {group.label}
              </div>
              {group.items.map((item) => {
                const isActive = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    aria-label={item.label}
                    aria-current={isActive ? "page" : undefined}
                    className={`relative group ${navLinkClasses(isActive)}`}
                  >
                    <span className="material-symbols-outlined">{item.icon}</span>
                    <span className={`label font-body-md text-body-md font-medium ${collapsed ? "lg:hidden" : ""}`}>
                      {item.label}
                    </span>
                    {item.href === "/beskeder" && hasUnreadMessages && (
                      <span
                        aria-label="Ulæste beskeder"
                        className={`w-2 h-2 rounded-full bg-error ml-auto animate-nh-pulse-ring text-error ${
                          collapsed ? "lg:hidden" : ""
                        }`}
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className={
                        collapsed
                          ? "hidden lg:group-hover:block absolute left-full top-1/2 -translate-y-1/2 ml-2 whitespace-nowrap rounded-md bg-on-surface text-surface font-label-md text-label-md font-medium px-2 py-1 shadow-sm z-50"
                          : "hidden"
                      }
                    >
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
        <div className="mt-auto px-2 pb-4 pt-4 border-t border-outline-variant flex flex-col gap-1">
          <div className={`flex items-center gap-3 px-3 py-2 mb-1 ${collapsed ? "lg:justify-center" : ""}`}>
            <Avatar name={userName} size={32} />
            <div className={collapsed ? "lg:hidden" : ""}>
              <p className="font-body-md text-body-md font-medium text-on-surface leading-tight">{userName}</p>
              <p className="font-label-md text-label-md text-on-surface-variant leading-tight">Ejer</p>
            </div>
          </div>
          {FOOTER_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`${navLinkClasses(isActive)} ${collapsed ? "lg:justify-center" : ""}`}
              >
                <span className="material-symbols-outlined">{item.icon}</span>
                <span className={`font-body-md text-body-md font-medium ${collapsed ? "lg:hidden" : ""}`}>{item.label}</span>
              </Link>
            );
          })}
          <form action={signOutAction}>
            <button type="submit" className={`w-full ${navLinkClasses(false)} ${collapsed ? "lg:justify-center" : ""}`}>
              <span className="material-symbols-outlined">logout</span>
              <span className={`font-body-md text-body-md font-medium ${collapsed ? "lg:hidden" : ""}`}>Log ud</span>
            </button>
          </form>
        </div>
      </nav>
    </>
  );
}
