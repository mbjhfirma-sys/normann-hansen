import { requireOwnerSession } from "@/lib/data/session";
import { getEmployeeWeekHours } from "@/lib/data/users";
import { getTodayTeamStatus } from "@/lib/data/time-entries";
import { getMondayOf } from "@/lib/calendar-week";
import { copenhagenDateString } from "@/lib/time";
import { TEAM_MEMBER_STATUS_LABELS, TEAM_MEMBER_STATUS_DOT_CLASSES } from "@/lib/status-labels";

function formatHours(minutes: number): string {
  return `${(minutes / 60).toFixed(1).replace(".", ",")} timer`;
}

export default async function EmployeeOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const employeeId = Number(id);
  const session = await requireOwnerSession();

  const weekStart = getMondayOf(new Date());
  const [teamStatus, weekHours] = await Promise.all([
    getTodayTeamStatus(session),
    getEmployeeWeekHours(session, employeeId, weekStart),
  ]);

  const status = teamStatus.find((t) => t.user.id === employeeId);
  const today = copenhagenDateString(new Date());
  const todayIndex = Math.floor(
    (new Date(today + "T00:00:00Z").getTime() - new Date(weekStart + "T00:00:00Z").getTime()) / 86400000
  );
  const hoursToday = todayIndex >= 0 && todayIndex < weekHours.days.length ? weekHours.days[todayIndex].totalMinutes : 0;
  const statusKey = status?.status ?? "not_started";

  return (
    <div className="space-y-section-gap">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter">
        <div className="bg-surface-container-lowest rounded-xl border border-surface-variant p-6">
          <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Status</h4>
          <p className="font-body-lg text-body-lg text-on-surface flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full inline-block ${TEAM_MEMBER_STATUS_DOT_CLASSES[statusKey]}`} />
            {TEAM_MEMBER_STATUS_LABELS[statusKey]}
            {status?.currentProjectName ? ` · ${status.isExtraWork ? "Ekstraarbejde: " : ""}${status.currentProjectName}` : ""}
          </p>
        </div>
        <div className="bg-surface-container-lowest rounded-xl border border-surface-variant p-6">
          <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Timer i dag</h4>
          <p className="font-headline-md text-headline-md text-on-surface">{formatHours(hoursToday)}</p>
        </div>
      </div>
      <div className="bg-surface-container-lowest rounded-xl border border-surface-variant p-6">
        <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Timer denne uge</h4>
        <p className="font-headline-md text-headline-md text-on-surface">{formatHours(weekHours.totalMinutes)}</p>
      </div>
    </div>
  );
}
