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
    ? "relative group flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-primary font-bold transition-transform"
    : "relative group flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors";
}

function tooltipClasses(collapsed: boolean) {
  return `absolute left-full top-1/2 ml-1.5 -translate-x-1 -translate-y-1/2 whitespace-nowrap rounded-[7px] bg-on-surface px-2.5 py-1.5 font-label-md text-label-md font-medium text-white opacity-0 shadow-sm pointer-events-none transition-[opacity,transform] duration-150 ease-in-out z-50 hidden ${
    collapsed ? "lg:block lg:group-hover:opacity-100 lg:group-hover:translate-x-0" : ""
  }`;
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
        className={`fixed left-0 top-0 h-full w-64 bg-surface shadow-sm flex flex-col z-40 transition-[width,transform] duration-300 lg:translate-x-0 lg:z-20 ${
          open ? "translate-x-0" : "-translate-x-full"
        } ${collapsed ? "lg:w-20" : "lg:w-64"}`}
      >
        <div className="h-16 flex items-center justify-between pl-4 pr-2 shrink-0">
          <Link href="/dashboard" onClick={onClose} className="min-w-0">
            <div className={`overflow-hidden transition-all duration-300 ${collapsed ? "lg:w-8" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.svg" alt="Normann & Hansen" className="h-9 w-auto max-w-none" />
            </div>
          </Link>
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Fold sidebar ud" : "Fold sidebar sammen"}
            className="hidden lg:flex w-7 h-7 shrink-0 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container"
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
            className="lg:hidden w-7 h-7 shrink-0 flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <div className="px-3 pb-4 pt-1 shrink-0">
          <Link
            href="/projekter"
            onClick={onClose}
            aria-label="Nyt Projekt"
            className={`relative group w-full bg-primary hover:bg-on-primary-fixed-variant text-on-primary font-body-md text-body-md font-medium py-2.5 px-4 rounded-[10px] shadow-sm shadow-primary/20 transition-colors flex items-center justify-center gap-2 ${
              collapsed ? "lg:justify-center lg:px-0" : ""
            }`}
          >
            <span className="material-symbols-outlined text-[18px] shrink-0">add</span>
            <span className={collapsed ? "lg:hidden" : ""}>Nyt Projekt</span>
            <span aria-hidden="true" className={tooltipClasses(collapsed)}>
              Nyt Projekt
            </span>
          </Link>
        </div>
        <div ref={navListRef} className="relative flex-1 overflow-y-auto [overflow-x:hidden] flex flex-col gap-1 px-2">
          <div
            ref={pillRef}
            style={{ opacity: 0 }}
            className="absolute left-2 right-2 rounded-[10px] bg-surface-container -z-10 transition-[transform,height] duration-300"
          />
          {NAV_GROUPS.map((group, groupIndex) => (
            <div key={group.label}>
              <div
                className={`px-3 pb-1 font-label-md text-[11px] font-bold text-on-surface-variant uppercase tracking-wide ${
                  groupIndex > 0 ? "pt-4" : ""
                } ${collapsed ? "lg:hidden" : ""}`}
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
                    className={navLinkClasses(isActive)}
                  >
                    <span className={`material-symbols-outlined ${isActive ? "icon-fill" : ""}`}>{item.icon}</span>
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
                    <span aria-hidden="true" className={tooltipClasses(collapsed)}>
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
        <div className="mt-auto px-2 pb-4 pt-4 border-t border-outline-variant flex flex-col gap-1">
          <div
            className={`group flex items-center gap-2.5 px-2 py-2 mb-1 rounded-[10px] hover:bg-surface-container-low transition-colors ${
              collapsed ? "lg:justify-center" : ""
            }`}
          >
            <Avatar name={userName} size={32} />
            <div className={`min-w-0 flex-1 ${collapsed ? "lg:hidden" : ""}`}>
              <p className="font-body-md text-body-md font-medium text-on-surface leading-tight truncate">{userName}</p>
              <p className="font-label-md text-label-md text-on-surface-variant leading-tight truncate">Ejer</p>
            </div>
            <span
              aria-hidden="true"
              className={`material-symbols-outlined text-[18px] text-outline group-hover:text-primary transition-colors ${
                collapsed ? "lg:hidden" : ""
              }`}
            >
              unfold_more
            </span>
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
                <span className={`material-symbols-outlined ${isActive ? "icon-fill" : ""}`}>{item.icon}</span>
                <span className={`font-body-md text-body-md font-medium ${collapsed ? "lg:hidden" : ""}`}>{item.label}</span>
                <span aria-hidden="true" className={tooltipClasses(collapsed)}>
                  {item.label}
                </span>
              </Link>
            );
          })}
          <form action={signOutAction}>
            <button type="submit" className={`w-full ${navLinkClasses(false)} ${collapsed ? "lg:justify-center" : ""}`}>
              <span className="material-symbols-outlined">logout</span>
              <span className={`font-body-md text-body-md font-medium ${collapsed ? "lg:hidden" : ""}`}>Log ud</span>
              <span aria-hidden="true" className={tooltipClasses(collapsed)}>
                Log ud
              </span>
            </button>
          </form>
        </div>
      </nav>
    </>
  );
}
