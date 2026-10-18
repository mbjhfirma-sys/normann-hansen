import { requireOwnerSession } from "@/lib/data/session";
import { listWeekTimeEntriesForReview, getRecentTimeEntryActivity } from "@/lib/data/time-entries";
import { listCarpenters } from "@/lib/data/users";
import { listProjects } from "@/lib/data/projects";
import { listAllOpenExtraWorkCases } from "@/lib/data/extra-work";
import { getMondayOf, addWeeks, formatWeekLabel } from "@/lib/calendar-week";
import { copenhagenDateString, formatCopenhagenDayLabel, formatCopenhagenTime } from "@/lib/time";
import { TimerReviewTable } from "@/components/timer/timer-review-table";

export default async function TimerPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { week } = await searchParams;
  const session = await requireOwnerSession();
  const weekStart = week ?? getMondayOf(new Date());

  const [rawEntries, carpenters, projects, activity, extraWorkCases] = await Promise.all([
    listWeekTimeEntriesForReview(session, weekStart),
    listCarpenters(session),
    listProjects(session),
    getRecentTimeEntryActivity(session),
    listAllOpenExtraWorkCases(session),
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
      workType: entry.extraWorkCaseId != null ? ("extra" as const) : ("normal" as const),
      extraWorkCaseId: entry.extraWorkCaseId,
      extraWorkCaseTitle: entry.extraWorkCaseTitle,
    };
  });

  return (
    <div className="space-y-gutter">
      <TimerReviewTable
        key={weekStart}
        title="Tidsregistrering"
        weekLabel={formatWeekLabel(weekStart)}
        todayHref={`/timer?week=${getMondayOf(new Date())}`}
        prevHref={`/timer?week=${addWeeks(weekStart, -1)}`}
        nextHref={`/timer?week=${addWeeks(weekStart, 1)}`}
        entries={entries}
        carpenters={carpenters}
        projects={projects}
        extraWorkCases={extraWorkCases}
        weekStart={weekStart}
        activity={activity}
      />
    </div>
  );
}
