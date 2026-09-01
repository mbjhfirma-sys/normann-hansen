import Link from "next/link";
import { requireOwnerSession } from "@/lib/data/session";
import { getProjectHours } from "@/lib/data/time-entries";
import { getMondayOf, addWeeks, formatWeekLabel } from "@/lib/calendar-week";

function formatMinutes(minutes: number): string {
  const hours = minutes / 60;
  return `${hours.toFixed(1).replace(".", ",")} timer`;
}

export default async function ProjectHoursPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ week?: string }>;
}) {
  const { id } = await params;
  const { week } = await searchParams;
  const projectId = Number(id);
  const session = await requireOwnerSession();

  const weekStart = week ?? getMondayOf(new Date());
  const { entries, totalMinutes } = await getProjectHours(session, projectId, weekStart);

  return (
    <div className="space-y-gutter">
      <div className="flex items-center justify-between">
        <h3 className="font-title-lg text-title-lg text-on-surface">{formatWeekLabel(weekStart)}</h3>
        <div className="flex gap-2">
          <Link
            href={`/projekter/${projectId}/timer?week=${addWeeks(weekStart, -1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Forrige
          </Link>
          <Link
            href={`/projekter/${projectId}/timer?week=${addWeeks(weekStart, 1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Næste
          </Link>
        </div>
      </div>
      <div className="bg-surface-container-lowest rounded-xl border border-surface-variant divide-y divide-surface-variant">
        {entries.length === 0 ? (
          <p className="p-4 font-body-md text-body-md text-on-surface-variant">Ingen registrerede timer denne uge.</p>
        ) : (
          entries.map((entry) => (
            <div key={entry.userId} className="flex justify-between p-4">
              <span className="font-body-md text-body-md text-on-surface">{entry.userName}</span>
              <span className="font-body-md text-body-md text-on-surface-variant">{formatMinutes(entry.totalMinutes)}</span>
            </div>
          ))
        )}
        <div className="flex justify-between p-4 font-title-lg text-title-lg text-on-surface">
          <span>Total</span>
          <span>{formatMinutes(totalMinutes)}</span>
        </div>
      </div>
    </div>
  );
}
