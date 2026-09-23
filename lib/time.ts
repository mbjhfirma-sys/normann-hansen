export function copenhagenDateString(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Copenhagen",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")!.value;
  const month = parts.find((p) => p.type === "month")!.value;
  const day = parts.find((p) => p.type === "day")!.value;
  return `${year}-${month}-${day}`;
}

export function copenhagenMinutesSinceMidnight(date: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Copenhagen",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export function formatCopenhagenTime(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Copenhagen",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${hour}:${minute}`;
}

const DAY_LABEL_FORMAT = new Intl.DateTimeFormat("da-DK", {
  timeZone: "Europe/Copenhagen",
  weekday: "short",
  day: "numeric",
  month: "short",
});

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** e.g. "Man, 16. Okt" — the Copenhagen calendar day this instant falls on. */
export function formatCopenhagenDayLabel(date: Date): string {
  const parts = DAY_LABEL_FORMAT.formatToParts(date);
  const weekday = (parts.find((p) => p.type === "weekday")?.value ?? "").replace(/\.$/, "");
  const day = parts.find((p) => p.type === "day")?.value ?? "";
  const month = (parts.find((p) => p.type === "month")?.value ?? "").replace(/\.$/, "");
  return `${capitalize(weekday)}, ${day}. ${capitalize(month)}`;
}

/** Time-of-day greeting for the given instant, in Copenhagen local time. */
export function copenhagenGreeting(date: Date): string {
  const hour = Math.floor(copenhagenMinutesSinceMidnight(date) / 60);
  if (hour >= 5 && hour < 10) return "Godmorgen";
  if (hour >= 10 && hour < 18) return "Goddag";
  if (hour >= 18 && hour < 24) return "Godaften";
  return "Godnat";
}

/** "09:41" for today, "i går" for yesterday, otherwise a formatted day label like "Søn, 6. Sep". */
export function formatRelativeCopenhagen(date: Date): string {
  const today = copenhagenDateString(new Date());
  const day = copenhagenDateString(date);
  if (day === today) return formatCopenhagenTime(date);
  const yesterday = copenhagenDateString(new Date(Date.now() - 24 * 60 * 60 * 1000));
  if (day === yesterday) return "i går";
  return formatCopenhagenDayLabel(date);
}

const NOTIFICATION_WEEKDAY_FORMAT = new Intl.DateTimeFormat("da-DK", { weekday: "long", timeZone: "Europe/Copenhagen" });

/** "Lige nu" / "2 min. siden" / "1 t. siden" / "I går" / a weekday name / a short date - finer-grained than formatRelativeCopenhagen, for a notification feed. */
export function formatNotificationTime(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Lige nu";
  if (diffMin < 60) return `${diffMin} min. siden`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} t. siden`;

  const yesterday = copenhagenDateString(new Date(Date.now() - 24 * 60 * 60 * 1000));
  if (copenhagenDateString(date) === yesterday) return "I går";

  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays < 7) {
    const weekday = NOTIFICATION_WEEKDAY_FORMAT.format(date);
    return weekday.charAt(0).toUpperCase() + weekday.slice(1);
  }

  return formatCopenhagenDayLabel(date);
}

/**
 * Inverse of copenhagenDateString/formatCopenhagenTime: given a wall-clock
 * date+time as observed in Copenhagen, returns the UTC instant it represents.
 * Denmark only ever uses two offsets (CET/UTC+1, CEST/UTC+2) — tries both and
 * verifies by round-tripping back through the same formatters, rather than
 * hand-rolling DST transition rules.
 */
export function copenhagenDateTimeToUTC(dateStr: string, timeStr: string): Date {
  for (const offsetHours of [2, 1]) {
    const candidate = new Date(`${dateStr}T${timeStr}:00.000Z`);
    candidate.setUTCHours(candidate.getUTCHours() - offsetHours);
    if (copenhagenDateString(candidate) === dateStr && formatCopenhagenTime(candidate) === timeStr) {
      return candidate;
    }
  }
  const fallback = new Date(`${dateStr}T${timeStr}:00.000Z`);
  fallback.setUTCHours(fallback.getUTCHours() - 1);
  return fallback;
}
