import { requireOwnerSession } from "@/lib/data/session";
import { listCarpenters, getEmployeeWeekHours } from "@/lib/data/users";
import { getTodayTeamStatus } from "@/lib/data/time-entries";
import { getWeeklyHoursTarget } from "@/lib/data/settings";
import { getMondayOf } from "@/lib/calendar-week";
import { EmployeeRoster } from "@/components/employees/employee-roster";

export default async function MedarbejderePage() {
  const session = await requireOwnerSession();
  const weekStart = getMondayOf(new Date());

  // includeArchived: true - an archived carpenter must stay reachable here so
  // the owner can find them again to un-archive; only the default-assignment
  // pickers (new project team, Kalender's carpenter list) exclude them.
  const [carpenters, teamStatus, weeklyHoursTarget] = await Promise.all([
    listCarpenters(session, { includeArchived: true }),
    getTodayTeamStatus(session),
    getWeeklyHoursTarget(session),
  ]);

  const employees = await Promise.all(
    carpenters.map(async (carpenter) => {
      const status = teamStatus.find((t) => t.user.id === carpenter.id);
      const { days, totalMinutes } = await getEmployeeWeekHours(session, carpenter.id, weekStart);
      return {
        id: carpenter.id,
        name: carpenter.name,
        avatarUrl: carpenter.avatarUrl,
        hiredYear: new Date(carpenter.createdAt).getFullYear(),
        status: status?.status ?? ("not_started" as const),
        currentProjectName: status?.currentProjectName ?? null,
        isExtraWork: status?.isExtraWork ?? false,
        totalMinutes,
        workedDays: days.map((d) => d.totalMinutes > 0),
      };
    })
  );

  return <EmployeeRoster employees={employees} weeklyHoursTarget={weeklyHoursTarget} />;
}
