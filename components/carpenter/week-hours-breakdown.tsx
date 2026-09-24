import Link from "next/link";

const SHORT_DATE = new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "short" });

function formatShortDate(dateStr: string): string {
  return SHORT_DATE.format(new Date(dateStr + "T00:00:00Z")).replace(".", "");
}

function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(1).replace(".", ",");
}

// The real work week: Mon-Thu 07:00-15:00 (8h), Fri 07:00-12:00 (5h) - the
// progress bar compares each day against its own actual shift length rather
// than an average of the weekly target across 5 identical days.
function referenceMinutesFor(dateStr: string): number {
  const isFriday = new Date(dateStr + "T00:00:00Z").getUTCDay() === 5;
  return isFriday ? 300 : 480;
}

export function WeekHoursBreakdown({
  days,
  todayDate,
}: {
  days: { label: string; date: string; totalMinutes: number }[];
  todayDate: string;
}) {
  return (
    <div className="bg-surface-container-lowest rounded-xl border border-surface-variant divide-y divide-surface-variant overflow-hidden">
      {days.map((day) => {
        const isToday = day.date === todayDate;
        const isFuture = day.date > todayDate;
        const referenceMinutes = referenceMinutesFor(day.date);
        const pct = Math.min(100, Math.round((day.totalMinutes / referenceMinutes) * 100));
        const content = (
          <>
            <div className="w-24 shrink-0">
              <p className="font-title-lg text-title-lg text-on-surface">{day.label}</p>
              <p className="font-label-md text-label-md text-on-surface-variant">{formatShortDate(day.date)}</p>
            </div>
            <div className="flex-1 h-2 bg-surface-container rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
            </div>
            <div className="w-14 shrink-0 text-right font-title-lg text-title-lg text-on-surface">{formatHours(day.totalMinutes)}t</div>
          </>
        );
        const className = `flex items-center gap-4 py-3.5 px-4 ${isToday ? "bg-primary/5" : ""}`;
        // A future day has nothing to edit yet - not a link, matches
        // saveMyDayEntries' own "no future dates" rule.
        return isFuture ? (
          <div key={day.date} className={className}>
            {content}
          </div>
        ) : (
          <Link key={day.date} href={`/mine-timer/${day.date}`} className={`${className} hover:bg-surface-container-low transition-colors`}>
            {content}
          </Link>
        );
      })}
    </div>
  );
}
