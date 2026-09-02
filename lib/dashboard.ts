// Pure helpers for app/(owner)/dashboard/page.tsx, split out so the
// map-building logic can be unit tested independently of the server
// component (which needs a live session/DB to render).

/**
 * Build a userId -> earliest scheduled startTime map from today's schedule
 * entries. A carpenter can have more than one entry on the same day (e.g. a
 * half-day split across two projects), and the source query
 * (`getWeekSchedule` in lib/data/schedule.ts) has no `.orderBy()`, so
 * Postgres row order is unspecified. Always keep the lexicographically
 * earliest "HH:MM" startTime per user, regardless of input order, so the
 * dashboard's "Planlagt" time is deterministic.
 */
export function buildScheduledStartByUserId<T extends { userId: number; startTime: string }>(
  entries: T[]
): Map<number, string> {
  const scheduledStartByUserId = new Map<number, string>();
  for (const entry of entries) {
    const existing = scheduledStartByUserId.get(entry.userId);
    if (existing === undefined || entry.startTime < existing) {
      scheduledStartByUserId.set(entry.userId, entry.startTime);
    }
  }
  return scheduledStartByUserId;
}
