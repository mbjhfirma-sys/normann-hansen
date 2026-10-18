import { copenhagenDateString } from "./time";

export function getMondayOf(date: Date): string {
  const localDateStr = copenhagenDateString(date);
  const d = new Date(localDateStr + "T00:00:00Z");
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d.toISOString().slice(0, 10);
}

export function addWeeks(weekStart: string, weeks: number): string {
  const d = new Date(weekStart + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + weeks * 7);
  return d.toISOString().slice(0, 10);
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function weekdayDates(weekStart: string): string[] {
  const dates: string[] = [];
  const d = new Date(weekStart + "T00:00:00Z");
  for (let i = 0; i < 5; i++) {
    dates.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return dates;
}

/** Full Mon-Sun week, unlike weekdayDates' Mon-Fri - for hours/timesheet views, where a
 * carpenter can log a weekend shift even though the Kalender grid only plans Mon-Fri. */
export function fullWeekDates(weekStart: string): string[] {
  const dates: string[] = [];
  const d = new Date(weekStart + "T00:00:00Z");
  for (let i = 0; i < 7; i++) {
    dates.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return dates;
}

export function weekdayName(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00Z");
  return new Intl.DateTimeFormat("da-DK", { weekday: "long", timeZone: "UTC" }).format(d);
}

export function formatWeekLabel(weekStart: string): string {
  const start = new Date(weekStart + "T00:00:00Z");
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);

  if (start.getUTCMonth() === end.getUTCMonth()) {
    const monthFmt = new Intl.DateTimeFormat("da-DK", { month: "long", timeZone: "UTC" });
    return `${start.getUTCDate()}.–${end.getUTCDate()}. ${monthFmt.format(end)}`;
  }

  const shortMonthFmt = new Intl.DateTimeFormat("da-DK", { month: "short", timeZone: "UTC" });
  return `${start.getUTCDate()}. ${shortMonthFmt.format(start)} – ${end.getUTCDate()}. ${shortMonthFmt.format(end)}`;
}
