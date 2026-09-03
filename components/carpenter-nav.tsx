"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";

const NAV_ITEMS = [
  { href: "/hjem", label: "Hjem", icon: "home" },
  { href: "/mit-kalender", label: "Kalender", icon: "calendar_month" },
  { href: "/mine-projekter", label: "Projekter", icon: "construction" },
  { href: "/mine-timer", label: "Timer", icon: "timer" },
];

export function CarpenterNav() {
  const pathname = usePathname();

  return (
    <nav className="fixed bottom-0 left-0 right-0 h-16 bg-surface-container-low border-t border-outline-variant flex z-20">
      {NAV_ITEMS.map((item) => {
        const isActive = pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={clsx(
              "flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 mx-1.5 transition-colors",
              isActive ? "bg-primary-container text-on-primary-container" : "text-on-surface-variant"
            )}
          >
            <span
              className="material-symbols-outlined"
              style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
            >
              {item.icon}
            </span>
            <span className="font-label-md text-label-md">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
