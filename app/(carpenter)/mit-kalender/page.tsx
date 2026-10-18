import Link from "next/link";
import { requireSession } from "@/lib/data/session";
import { getMyWeekSchedule } from "@/lib/data/schedule";
import { getMondayOf, addWeeks, formatWeekLabel, weekdayName } from "@/lib/calendar-week";

const SHORT_DATE = new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "short" });

function formatShortDate(dateStr: string): string {
  return SHORT_DATE.format(new Date(dateStr + "T00:00:00Z")).replace(".", "");
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default async function CarpenterCalendarPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const { week } = await searchParams;
  const session = await requireSession();
  const weekStart = week ?? getMondayOf(new Date());

  const entries = (await getMyWeekSchedule(session, weekStart)).sort(
    (a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime)
  );

  const entriesByDate = new Map<string, typeof entries>();
  for (const entry of entries) {
    entriesByDate.set(entry.date, [...(entriesByDate.get(entry.date) ?? []), entry]);
  }

  return (
    <div className="space-y-gutter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h3 className="font-title-lg text-title-lg text-on-surface">{formatWeekLabel(weekStart)}</h3>
        <div className="flex gap-2">
          <Link
            href={`/mit-kalender?week=${addWeeks(weekStart, -1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Forrige
          </Link>
          <Link
            href={`/mit-kalender?week=${addWeeks(weekStart, 1)}`}
            className="px-3 py-1.5 rounded-lg border border-outline-variant font-label-md text-label-md text-on-surface-variant"
          >
            Næste
          </Link>
        </div>
      </div>
      {entries.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen planlagte vagter denne uge.</p>
      ) : (
        <div className="space-y-4">
          {[...entriesByDate.entries()].map(([date, dayEntries]) => (
            <div key={date}>
              <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">
                {capitalize(weekdayName(date))} · {formatShortDate(date)}
              </h4>
              <div className="space-y-2">
                {dayEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="bg-surface-container-lowest rounded-xl border border-surface-variant p-4 flex justify-between items-center"
                  >
                    <p className="font-body-md text-body-md text-on-surface font-medium">{entry.projectName}</p>
                    <p className="font-label-md text-label-md text-on-surface-variant">
                      {entry.startTime.slice(0, 5)}–{entry.endTime.slice(0, 5)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
