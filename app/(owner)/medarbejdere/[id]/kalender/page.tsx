import Link from "next/link";
import { requireOwnerSession } from "@/lib/data/session";
import { getWeekSchedule } from "@/lib/data/schedule";
import { getMondayOf, addWeeks, formatWeekLabel } from "@/lib/calendar-week";

export default async function EmployeeCalendarPage({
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

  const allEntries = await getWeekSchedule(session, weekStart);
  const entries = allEntries.filter((e) => e.userId === employeeId).sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-gutter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h3 className="font-title-lg text-title-lg text-on-surface">{formatWeekLabel(weekStart)}</h3>
        <div className="flex gap-2">
          <Link
            href={`/medarbejdere/${employeeId}/kalender?week=${addWeeks(weekStart, -1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Forrige
          </Link>
          <Link
            href={`/medarbejdere/${employeeId}/kalender?week=${addWeeks(weekStart, 1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Næste
          </Link>
        </div>
      </div>
      {entries.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen planlagte vagter denne uge.</p>
      ) : (
        <div className="space-y-2">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="bg-surface-container-lowest rounded-xl border border-surface-variant p-4 flex justify-between items-center"
            >
              <div>
                <p className="font-body-md text-body-md text-on-surface font-medium">{entry.projectName}</p>
                <p className="font-label-md text-label-md text-on-surface-variant">{entry.date}</p>
              </div>
              <p className="font-label-md text-label-md text-on-surface-variant">
                {entry.startTime.slice(0, 5)}–{entry.endTime.slice(0, 5)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
