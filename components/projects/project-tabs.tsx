"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { slug: "overblik", label: "Overblik" },
  { slug: "opgaver", label: "Opgaver" },
  { slug: "materialer", label: "Materialer" },
  { slug: "timer", label: "Timer" },
  { slug: "kvalitetssikring", label: "Kvalitetssikring" },
  { slug: "dokumenter", label: "Dokumenter" },
  { slug: "noter", label: "Noter" },
];

export function ProjectTabs({ projectId }: { projectId: number }) {
  const pathname = usePathname();

  return (
    <div className="border-b border-surface-variant flex gap-6 overflow-x-auto">
      {TABS.map((tab) => {
        const href = `/projekter/${projectId}/${tab.slug}`;
        const isActive = pathname === href;
        return (
          <Link
            key={tab.slug}
            href={href}
            className={
              isActive
                ? "font-title-lg text-title-lg text-primary pb-3 -mb-px border-b-2 border-primary shrink-0 whitespace-nowrap"
                : "font-title-lg text-title-lg text-on-surface-variant hover:text-primary pb-3 -mb-px border-b-2 border-transparent shrink-0 whitespace-nowrap"
            }
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
