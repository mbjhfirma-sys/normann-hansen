import type { ActualDayEntry } from "./data/time-entries";

export type PlannedDayEntry = {
  userId: number;
  projectId: number;
  date: string;
  startTime: string;
  endTime: string;
};

export type DayComparison = {
  userId: number;
  date: string;
  plannedProjectIds: number[];
  actualProjectIds: number[];
  plannedMinutes: number;
  actualMinutes: number;
  matches: boolean;
};

function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

function uniqueSorted(ids: number[]): number[] {
  return [...new Set(ids)].sort((a, b) => a - b);
}

function sameProjectSet(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((id, i) => id === b[i]);
}

/**
 * Per (carpenter, day) comparison of the planned schedule against what was
 * actually registered - purely a read-side overlay, never mutates either
 * source. `matches` is true only when the same set of projects was both
 * planned and logged, and the total minutes are within tolerance - a
 * carpenter who worked the right project for a different number of hours
 * than planned still shows as a mismatch, same as working an unplanned one.
 */
export function compareDayPlannedVsActual(
  planned: PlannedDayEntry[],
  actual: ActualDayEntry[],
  toleranceMinutes = 15
): DayComparison[] {
  const keys = new Set<string>();
  for (const p of planned) keys.add(`${p.userId}|${p.date}`);
  for (const a of actual) keys.add(`${a.userId}|${a.date}`);

  return [...keys].map((key) => {
    const [userIdStr, date] = key.split("|");
    const userId = Number(userIdStr);

    const plannedForDay = planned.filter((p) => p.userId === userId && p.date === date);
    const actualForDay = actual.filter((a) => a.userId === userId && a.date === date);

    const plannedMinutes = plannedForDay.reduce((sum, p) => sum + Math.max(0, toMinutes(p.endTime) - toMinutes(p.startTime)), 0);
    const actualMinutes = actualForDay.reduce((sum, a) => sum + a.minutes, 0);

    const plannedProjectIds = uniqueSorted(plannedForDay.map((p) => p.projectId));
    const actualProjectIds = uniqueSorted(actualForDay.map((a) => a.projectId));

    const matches = sameProjectSet(plannedProjectIds, actualProjectIds) && Math.abs(plannedMinutes - actualMinutes) <= toleranceMinutes;

    return { userId, date, plannedProjectIds, actualProjectIds, plannedMinutes, actualMinutes, matches };
  });
}
