import Link from "next/link";
import { requireOwnerSession } from "@/lib/data/session";
import { getWeeklyHoursTable } from "@/lib/data/users";
import { listProjects } from "@/lib/data/projects";
import { getMondayOf, addWeeks, formatWeekLabel } from "@/lib/calendar-week";
import { HoursTable } from "@/components/hours/hours-table";

export default async function TimerPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { week } = await searchParams;
  const session = await requireOwnerSession();
  const weekStart = week ?? getMondayOf(new Date());

  const [rows, projects] = await Promise.all([getWeeklyHoursTable(session, weekStart), listProjects(session)]);

  return (
    <div className="space-y-gutter">
      <div className="flex items-center justify-between">
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Timer</h2>
        <div className="flex items-center gap-2">
          <Link
            href={`/timer?week=${getMondayOf(new Date())}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            I dag
          </Link>
          <Link
            href={`/timer?week=${addWeeks(weekStart, -1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Forrige
          </Link>
          <span className="font-title-lg text-title-lg text-on-surface px-2">{formatWeekLabel(weekStart)}</span>
          <Link
            href={`/timer?week=${addWeeks(weekStart, 1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Næste
          </Link>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen medarbejdere endnu.</p>
      ) : (
        <HoursTable rows={rows} projects={projects} weekStart={weekStart} />
      )}
    </div>
  );
}
