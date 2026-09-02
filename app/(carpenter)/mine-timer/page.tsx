import Link from "next/link";
import { requireSession } from "@/lib/data/session";
import { getMyWeekHours } from "@/lib/data/users";
import { getMondayOf, addWeeks, formatWeekLabel } from "@/lib/calendar-week";

function formatHours(minutes: number): string {
  return `${(minutes / 60).toFixed(1).replace(".", ",")} timer`;
}

export default async function CarpenterHoursPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { week } = await searchParams;
  const session = await requireSession();
  const weekStart = week ?? getMondayOf(new Date());

  const { days, totalMinutes } = await getMyWeekHours(session, weekStart);

  return (
    <div className="space-y-gutter">
      <div className="flex items-center justify-between">
        <h3 className="font-title-lg text-title-lg text-on-surface">{formatWeekLabel(weekStart)}</h3>
        <div className="flex gap-2">
          <Link
            href={`/mine-timer?week=${addWeeks(weekStart, -1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Forrige
          </Link>
          <Link
            href={`/mine-timer?week=${addWeeks(weekStart, 1)}`}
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
