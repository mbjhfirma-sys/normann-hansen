const SHORT_DATE = new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "short" });

function formatShortDate(dateStr: string): string {
  return SHORT_DATE.format(new Date(dateStr + "T00:00:00Z")).replace(".", "");
}

function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(1).replace(".", ",");
}

export function WeekHoursBreakdown({
  days,
  referenceMinutes,
  todayDate,
}: {
  days: { label: string; date: string; totalMinutes: number }[];
  referenceMinutes: number;
  todayDate: string;
}) {
  return (
    <div className="bg-surface-container-lowest rounded-xl border border-surface-variant divide-y divide-surface-variant overflow-hidden">
      {days.map((day) => {
        const isToday = day.date === todayDate;
        const pct = referenceMinutes > 0 ? Math.min(100, Math.round((day.totalMinutes / referenceMinutes) * 100)) : 0;
        return (
          <div key={day.date} className={`flex items-center gap-4 py-3.5 px-4 ${isToday ? "bg-primary/5" : ""}`}>
            <div className="w-24 shrink-0">
              <p className="font-title-lg text-title-lg text-on-surface">{day.label}</p>
              <p className="font-label-md text-label-md text-on-surface-variant">{formatShortDate(day.date)}</p>
            </div>
            <div className="flex-1 h-2 bg-surface-container rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
            </div>
            <div className="w-14 shrink-0 text-right font-title-lg text-title-lg text-on-surface">{formatHours(day.totalMinutes)}t</div>
          </div>
        );
      })}
    </div>
  );
}
