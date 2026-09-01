import Link from "next/link";
import { requireOwnerSession } from "@/lib/data/session";
import { listCarpenters } from "@/lib/data/users";
import { getWeekSchedule } from "@/lib/data/schedule";
import { listProjects } from "@/lib/data/projects";
import { getMondayOf, addWeeks, formatWeekLabel } from "@/lib/calendar-week";
import { WeekGrid } from "@/components/calendar/week-grid";

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { week } = await searchParams;
  const session = await requireOwnerSession();
  const weekStart = week ?? getMondayOf(new Date());

  const [carpenters, entries, projects] = await Promise.all([
    listCarpenters(session),
    getWeekSchedule(session, weekStart),
    listProjects(session),
  ]);

  return (
    <div className="space-y-gutter">
      <div className="flex items-center justify-between">
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Kalender</h2>
        <div className="flex items-center gap-2">
          <Link
            href={`/kalender?week=${getMondayOf(new Date())}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            I dag
          </Link>
          <Link
            href={`/kalender?week=${addWeeks(weekStart, -1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Forrige
          </Link>
          <span className="font-title-lg text-title-lg text-on-surface px-2">{formatWeekLabel(weekStart)}</span>
          <Link
            href={`/kalender?week=${addWeeks(weekStart, 1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Næste
          </Link>
        </div>
      </div>
      <WeekGrid key={weekStart} carpenters={carpenters} projects={projects} weekStart={weekStart} entries={entries} />
    </div>
  );
}
