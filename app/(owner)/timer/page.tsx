import Link from "next/link";
import { requireOwnerSession } from "@/lib/data/session";
import { listWeekTimeEntriesForReview } from "@/lib/data/time-entries";
import { listCarpenters } from "@/lib/data/users";
import { listProjects } from "@/lib/data/projects";
import { getMondayOf, addWeeks, formatWeekLabel } from "@/lib/calendar-week";
import { copenhagenDateString, formatCopenhagenDayLabel, formatCopenhagenTime } from "@/lib/time";
import { TimerReviewTable } from "@/components/timer/timer-review-table";

export default async function TimerPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { week } = await searchParams;
  const session = await requireOwnerSession();
  const weekStart = week ?? getMondayOf(new Date());

  const [rawEntries, carpenters, projects] = await Promise.all([
    listWeekTimeEntriesForReview(session, weekStart),
    listCarpenters(session),
    listProjects(session),
  ]);

  // listWeekTimeEntriesForReview only returns closed entries (endedAt is
  // never null here) - an approval review has nothing meaningful to show
  // for a shift that's still in progress.
  const entries = rawEntries.map((entry) => {
    const endedAt = entry.endedAt!;
    return {
      id: entry.id,
      userId: entry.userId,
      userName: entry.userName,
      userAvatarUrl: entry.userAvatarUrl,
      projectId: entry.projectId,
      projectName: entry.projectName,
      date: copenhagenDateString(entry.startedAt),
      dayLabel: formatCopenhagenDayLabel(entry.startedAt),
      startTime: formatCopenhagenTime(entry.startedAt),
      endTime: formatCopenhagenTime(endedAt),
      hours: (endedAt.getTime() - entry.startedAt.getTime()) / 3600000,
      activity: entry.activity,
      approvalStatus: entry.approvalStatus,
    };
  });

  return (
    <div className="space-y-gutter">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="font-headline-lg text-headline-lg font-bold text-on-background">Tidsregistrering</h2>
          <p className="font-body-md text-body-md text-on-surface-variant mt-1">{formatWeekLabel(weekStart)}</p>
        </div>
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
          <Link
            href={`/timer?week=${addWeeks(weekStart, 1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Næste
          </Link>
        </div>
      </div>
      <TimerReviewTable key={weekStart} entries={entries} carpenters={carpenters} projects={projects} weekStart={weekStart} />
    </div>
  );
}
