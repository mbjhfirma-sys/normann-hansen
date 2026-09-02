import { requireOwnerSession } from "@/lib/data/session";
import { listCarpenters, getEmployeeWeekHours } from "@/lib/data/users";
import { getTodayTeamStatus } from "@/lib/data/time-entries";
import { getMondayOf } from "@/lib/calendar-week";
import { EmployeeCard } from "@/components/employees/employee-card";
import { NewEmployeeDialog } from "@/components/employees/new-employee-dialog";

export default async function MedarbejderePage() {
  const session = await requireOwnerSession();
  const weekStart = getMondayOf(new Date());

  const [carpenters, teamStatus] = await Promise.all([listCarpenters(session), getTodayTeamStatus(session)]);

  const employees = await Promise.all(
    carpenters.map(async (carpenter) => {
      const status = teamStatus.find((t) => t.user.id === carpenter.id);
      const { totalMinutes } = await getEmployeeWeekHours(session, carpenter.id, weekStart);
      return {
        id: carpenter.id,
        name: carpenter.name,
        avatarUrl: carpenter.avatarUrl,
        status: status?.status ?? ("not_started" as const),
        currentProjectName: status?.currentProjectName ?? null,
        totalMinutes,
      };
    })
  );

  return (
    <div className="space-y-section-gap">
      <div className="flex items-center justify-between">
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Medarbejdere</h2>
        <NewEmployeeDialog />
      </div>
      {employees.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen medarbejdere endnu.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter">
          {employees.map((employee) => (
            <EmployeeCard key={employee.id} employee={employee} />
          ))}
        </div>
      )}
    </div>
  );
}
