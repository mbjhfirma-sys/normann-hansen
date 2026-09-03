"use client";

import Link from "next/link";

interface TimerPageHeaderProps {
  title: string;
  weekLabel: string;
  todayHref: string;
  prevHref: string;
  nextHref: string;
  onExportCsv: () => void;
  onApproveSelected: () => void;
  selectedCount: number;
  approving: boolean;
}

// Mirrors owner_hours_time_tracking_1/code.html's header row exactly (title +
// week-label on the left, Eksportér CSV / Godkend Valgte on the right), with
// one addition: a bordered week-nav pill borrowed visually from
// owner_hours_overview/code.html's chevron_left / "I dag" / chevron_right
// control (that mockup's layout is otherwise out of scope - see brief). The
// pill's three links keep the exact same navigation targets the old
// three-separate-link row in page.tsx used to point at.
export function TimerPageHeader({
  title,
  weekLabel,
  todayHref,
  prevHref,
  nextHref,
  onExportCsv,
  onApproveSelected,
  selectedCount,
  approving,
}: TimerPageHeaderProps) {
  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <h2 className="font-headline-lg text-headline-lg font-bold text-on-background">{title}</h2>
        <p className="font-body-md text-body-md text-on-surface-variant mt-1">{weekLabel}</p>
      </div>
      <div className="flex items-center gap-3 w-full md:w-auto flex-wrap justify-end">
        <div className="flex items-center bg-surface border border-outline-variant rounded-lg overflow-hidden shadow-sm">
          <Link
            href={prevHref}
            aria-label="Forrige uge"
            className="px-3 py-2 hover:bg-surface-container-high text-on-surface-variant transition-colors border-r border-outline-variant flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[20px]">chevron_left</span>
          </Link>
          <Link
            href={todayHref}
            className="px-4 py-2 hover:bg-surface-container-high text-on-background font-label-md text-label-md transition-colors border-r border-outline-variant font-medium"
          >
            I dag
          </Link>
          <Link
            href={nextHref}
            aria-label="Næste uge"
            className="px-3 py-2 hover:bg-surface-container-high text-on-surface-variant transition-colors flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[20px]">chevron_right</span>
          </Link>
        </div>
        <button
          type="button"
          onClick={onExportCsv}
          className="flex-1 md:flex-none px-4 py-2 border border-outline-variant rounded-lg text-on-surface-variant font-body-md text-body-md hover:bg-surface-container-low transition-colors flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px]">download</span>
          Eksportér CSV
        </button>
        <button
          type="button"
          onClick={onApproveSelected}
          disabled={selectedCount === 0 || approving}
          className="flex-1 md:flex-none px-4 py-2 bg-primary text-on-primary rounded-lg font-body-md text-body-md hover:bg-on-primary-fixed-variant transition-colors flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          Godkend Valgte{selectedCount > 0 ? ` (${selectedCount})` : ""}
        </button>
      </div>
    </div>
  );
}
