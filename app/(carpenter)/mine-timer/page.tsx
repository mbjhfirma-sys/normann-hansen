import Link from "next/link";
import { requireSession } from "@/lib/data/session";
import { getMyWeekHours } from "@/lib/data/users";
import { getWeeklyHoursTarget } from "@/lib/data/settings";
import { getMondayOf, addWeeks, formatWeekLabel, weekdayDates } from "@/lib/calendar-week";
import { copenhagenDateString } from "@/lib/time";
import { StatCard } from "@/components/projects/stat-card";
import { WeekHoursBreakdown } from "@/components/carpenter/week-hours-breakdown";

function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(1).replace(".", ",");
}

export default async function CarpenterHoursPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { week } = await searchParams;
  const session = await requireSession();
  const weekStart = week ?? getMondayOf(new Date());

  const [{ days, totalMinutes }, weeklyHoursTarget] = await Promise.all([
    getMyWeekHours(session, weekStart),
    getWeeklyHoursTarget(session),
  ]);

  const dates = weekdayDates(weekStart);
  const daysWithDates = days.map((day, i) => ({ ...day, date: dates[i] }));
  const todayDate = copenhagenDateString(new Date());

  const workedDays = days.filter((d) => d.totalMinutes > 0).length;
  const avgMinutes = workedDays > 0 ? totalMinutes / workedDays : 0;
  const targetMinutes = weeklyHoursTarget * 60;
  const targetPct = targetMinutes > 0 ? Math.round((totalMinutes / targetMinutes) * 100) : 0;
  const referenceMinutes = targetMinutes / 5;

  return (
    <div className="space-y-section-gap">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-headline-lg text-headline-lg text-on-surface">Timer</h2>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">{formatWeekLabel(weekStart)}</p>
        </div>
        <div className="flex items-center bg-surface border border-outline-variant rounded-lg overflow-hidden shadow-sm w-fit">
          <Link
            href={`/mine-timer?week=${addWeeks(weekStart, -1)}`}
            aria-label="Forrige uge"
            className="px-3 py-2 hover:bg-surface-container-high text-on-surface-variant transition-colors border-r border-outline-variant flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[20px]">chevron_left</span>
          </Link>
          <Link
            href={`/mine-timer?week=${getMondayOf(new Date())}`}
            className="px-4 py-2 hover:bg-surface-container-high text-on-background font-label-md text-label-md transition-colors border-r border-outline-variant font-medium"
          >
            I dag
          </Link>
          <Link
            href={`/mine-timer?week=${addWeeks(weekStart, 1)}`}
            aria-label="Næste uge"
            className="px-3 py-2 hover:bg-surface-container-high text-on-surface-variant transition-colors flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-[20px]">chevron_right</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon="schedule" label="Denne uge" value={formatHours(totalMinutes)} sublabel="timer registreret" />
        <StatCard icon="flag" label="Mål" value={`${targetPct}%`} sublabel={`af ${weeklyHoursTarget} timer/uge`} />
        <StatCard icon="event_available" label="Dage arbejdet" value={workedDays} sublabel="ud af 5 dage" />
        <StatCard icon="trending_up" label="Gennemsnit" value={formatHours(avgMinutes)} sublabel="pr. arbejdsdag" />
      </div>

      <WeekHoursBreakdown days={daysWithDates} referenceMinutes={referenceMinutes} todayDate={todayDate} />
    </div>
  );
}
