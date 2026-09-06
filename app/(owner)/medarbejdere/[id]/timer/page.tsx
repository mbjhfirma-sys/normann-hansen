import Link from "next/link";
import { requireOwnerSession } from "@/lib/data/session";
import { getEmployeeWeekHours } from "@/lib/data/users";
import { getMondayOf, addWeeks, formatWeekLabel } from "@/lib/calendar-week";

function formatHours(minutes: number): string {
  return `${(minutes / 60).toFixed(1).replace(".", ",")} timer`;
}

export default async function EmployeeHoursPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ week?: string }>;
}) {
  const { id } = await params;
  const { week } = await searchParams;
  const employeeId = Number(id);
  const session = await requireOwnerSession();
  const weekStart = week ?? getMondayOf(new Date());

  const { days, totalMinutes } = await getEmployeeWeekHours(session, employeeId, weekStart);

  return (
    <div className="space-y-gutter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h3 className="font-title-lg text-title-lg text-on-surface">{formatWeekLabel(weekStart)}</h3>
        <div className="flex gap-2">
          <Link
            href={`/medarbejdere/${employeeId}/timer?week=${addWeeks(weekStart, -1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Forrige
          </Link>
          <Link
            href={`/medarbejdere/${employeeId}/timer?week=${addWeeks(weekStart, 1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Næste
          </Link>
        </div>
      </div>
      <div className="bg-surface-container-lowest rounded-xl border border-surface-variant divide-y divide-surface-variant">
        {days.map((day) => (
          <div key={day.label} className="flex justify-between p-4">
            <span className="font-body-md text-body-md text-on-surface">{day.label}</span>
            <span className="font-body-md text-body-md text-on-surface-variant">{formatHours(day.totalMinutes)}</span>
          </div>
        ))}
        <div className="flex justify-between p-4 font-title-lg text-title-lg text-on-surface">
          <span>Total</span>
          <span>{formatHours(totalMinutes)}</span>
        </div>
      </div>
    </div>
  );
}
