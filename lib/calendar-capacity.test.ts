import { describe, it, expect } from "vitest";
import { computeWeeklyMinutesByCarpenter, buildCapacityRows, findConflictingEntryIds } from "./calendar-capacity";

describe("computeWeeklyMinutesByCarpenter", () => {
  it("sums minutes per carpenter across multiple entries", () => {
    const result = computeWeeklyMinutesByCarpenter([
      { id: 1, userId: 10, date: "2026-09-07", startTime: "07:00", endTime: "15:00" },
      { id: 2, userId: 10, date: "2026-09-08", startTime: "07:00", endTime: "12:00" },
      { id: 3, userId: 11, date: "2026-09-07", startTime: "08:00", endTime: "16:00" },
    ]);
    expect(result.get(10)).toBe(8 * 60 + 5 * 60);
    expect(result.get(11)).toBe(8 * 60);
  });
});

describe("buildCapacityRows", () => {
  it("returns a row for every carpenter, defaulting to zero minutes when unscheduled", () => {
    const rows = buildCapacityRows(
      [{ id: 1, userId: 10, date: "2026-09-07", startTime: "07:00", endTime: "15:00" }],
      [10, 20]
    );
    expect(rows).toEqual([
      { userId: 10, totalMinutes: 480, targetMinutes: 2400 },
      { userId: 20, totalMinutes: 0, targetMinutes: 2400 },
    ]);
  });
});

describe("findConflictingEntryIds", () => {
  it("flags two overlapping entries for the same carpenter on the same day", () => {
    const conflicts = findConflictingEntryIds([
      { id: 1, userId: 10, date: "2026-09-09", startTime: "08:00", endTime: "12:00" },
      { id: 2, userId: 10, date: "2026-09-09", startTime: "10:00", endTime: "16:00" },
    ]);
    expect(conflicts.has(1)).toBe(true);
    expect(conflicts.has(2)).toBe(true);
  });

  it("does not flag back-to-back entries that only touch at the boundary", () => {
    const conflicts = findConflictingEntryIds([
      { id: 1, userId: 10, date: "2026-09-09", startTime: "08:00", endTime: "12:00" },
      { id: 2, userId: 10, date: "2026-09-09", startTime: "12:00", endTime: "16:00" },
    ]);
    expect(conflicts.size).toBe(0);
  });

  it("does not flag overlapping times for different carpenters or different days", () => {
    const conflicts = findConflictingEntryIds([
      { id: 1, userId: 10, date: "2026-09-09", startTime: "08:00", endTime: "16:00" },
      { id: 2, userId: 11, date: "2026-09-09", startTime: "08:00", endTime: "16:00" },
      { id: 3, userId: 10, date: "2026-09-10", startTime: "08:00", endTime: "16:00" },
    ]);
    expect(conflicts.size).toBe(0);
  });
});
