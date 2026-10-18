import Link from "next/link";
import { requireOwnerSession } from "@/lib/data/session";
import { listCarpenters } from "@/lib/data/users";
import { getWeekSchedule, getRecentScheduleActivity } from "@/lib/data/schedule";
import { getWeekActualTimeEntries, getMissingRegistrations } from "@/lib/data/time-entries";
import { listSchedulableProjects, listRemovedAssignments } from "@/lib/data/projects";
import { getWeeklyHoursTarget } from "@/lib/data/settings";
import { getMondayOf, addWeeks, formatWeekLabel } from "@/lib/calendar-week";
import { getCopenhagenWeekdayForecast } from "@/lib/weather";
import { WeekGrid } from "@/components/calendar/week-grid";

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { week } = await searchParams;
  const session = await requireOwnerSession();
  const weekStart = week ?? getMondayOf(new Date());

  const [carpenters, entries, projects, forecast, activity, weeklyHoursTarget, removedAssignments, actualEntries, missingRegistrations] =
    await Promise.all([
      listCarpenters(session),
      getWeekSchedule(session, weekStart),
      listSchedulableProjects(session),
      getCopenhagenWeekdayForecast(),
      getRecentScheduleActivity(session),
      getWeeklyHoursTarget(session),
      listRemovedAssignments(session),
      getWeekActualTimeEntries(session, weekStart),
      getMissingRegistrations(session),
    ]);

  return (
    <div className="space-y-gutter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Kalender</h2>
        <div className="flex items-center gap-2 flex-wrap">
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
      <WeekGrid
        key={weekStart}
        carpenters={carpenters}
        projects={projects}
        weekStart={weekStart}
        entries={entries}
        forecast={forecast}
        activity={activity}
        weeklyHoursTarget={weeklyHoursTarget}
        removedAssignments={removedAssignments}
        actualEntries={actualEntries}
        missingRegistrations={missingRegistrations}
      />
    </div>
  );
}
