"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { slug: "oversigt", label: "Oversigt" },
  { slug: "kalender", label: "Kalender" },
  { slug: "timer", label: "Timer" },
  { slug: "projekter", label: "Projekter" },
];

export function EmployeeTabs({ employeeId }: { employeeId: number }) {
  const pathname = usePathname();

  return (
    <div className="border-b border-surface-variant flex gap-6">
      {TABS.map((tab) => {
        const href = `/medarbejdere/${employeeId}/${tab.slug}`;
        const isActive = pathname === href;
        return (
          <Link
            key={tab.slug}
            href={href}
            className={
              isActive
                ? "font-title-lg text-title-lg text-primary pb-3 -mb-px border-b-2 border-primary"
                : "font-title-lg text-title-lg text-on-surface-variant hover:text-primary pb-3 -mb-px border-b-2 border-transparent"
            }
          >
            {tab.label}
          </Link>
        );
      })}
    </div>
  );
}
