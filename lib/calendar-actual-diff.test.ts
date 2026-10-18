import { describe, it, expect } from "vitest";
import { compareDayPlannedVsActual, type PlannedDayEntry } from "./calendar-actual-diff";
import type { ActualDayEntry } from "./data/time-entries";

function actual(overrides: Partial<ActualDayEntry> = {}): ActualDayEntry {
  return {
    id: 1,
    userId: 1,
    projectId: 10,
    projectName: "Nyt tag",
    date: "2026-09-07",
    startTime: "07:00",
    endTime: "15:00",
    minutes: 480,
    workType: "production",
    ...overrides,
  };
}

function planned(overrides: Partial<PlannedDayEntry> = {}): PlannedDayEntry {
  return { userId: 1, projectId: 10, date: "2026-09-07", startTime: "07:00", endTime: "15:00", ...overrides };
}

describe("compareDayPlannedVsActual", () => {
  it("matches when the same project was planned and logged for close to the same duration", () => {
    const result = compareDayPlannedVsActual([planned()], [actual()]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ matches: true, plannedMinutes: 480, actualMinutes: 480 });
  });

  it("flags a mismatch when the logged project differs from the planned one", () => {
    const result = compareDayPlannedVsActual([planned({ projectId: 10 })], [actual({ projectId: 11 })]);
    expect(result[0].matches).toBe(false);
    expect(result[0].plannedProjectIds).toEqual([10]);
    expect(result[0].actualProjectIds).toEqual([11]);
  });

  it("flags a mismatch when the duration differs beyond tolerance, even on the same project", () => {
    const result = compareDayPlannedVsActual([planned()], [actual({ startTime: "07:00", endTime: "11:00", minutes: 240 })]);
    expect(result[0].matches).toBe(false);
  });

  it("stays within tolerance for a small rounding difference", () => {
    const result = compareDayPlannedVsActual([planned()], [actual({ minutes: 475 })], 15);
    expect(result[0].matches).toBe(true);
  });

  it("flags a mismatch when work was planned but nothing was logged", () => {
    const result = compareDayPlannedVsActual([planned()], []);
    expect(result[0].matches).toBe(false);
    expect(result[0].actualMinutes).toBe(0);
  });

  it("flags a mismatch for unplanned work that was logged anyway", () => {
    const result = compareDayPlannedVsActual([], [actual()]);
    expect(result[0].matches).toBe(false);
    expect(result[0].plannedMinutes).toBe(0);
  });

  it("keeps separate carpenters and days independent", () => {
    const result = compareDayPlannedVsActual(
      [planned({ userId: 1, date: "2026-09-07" }), planned({ userId: 2, date: "2026-09-08" })],
      [actual({ userId: 1, date: "2026-09-07" }), actual({ userId: 2, date: "2026-09-08", projectId: 99 })]
    );
    const forUser1 = result.find((r) => r.userId === 1 && r.date === "2026-09-07")!;
    const forUser2 = result.find((r) => r.userId === 2 && r.date === "2026-09-08")!;
    expect(forUser1.matches).toBe(true);
    expect(forUser2.matches).toBe(false);
  });
});
