export function getMondayOf(date: Date): string {
  const utcDate = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utcDate.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  utcDate.setUTCDate(utcDate.getUTCDate() + diff);
  return utcDate.toISOString().slice(0, 10);
}

export function addWeeks(weekStart: string, weeks: number): string {
  const d = new Date(weekStart + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + weeks * 7);
  return d.toISOString().slice(0, 10);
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
