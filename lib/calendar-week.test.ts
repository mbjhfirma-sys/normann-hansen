import { describe, it, expect } from "vitest";
import { getMondayOf, addWeeks, formatWeekLabel, weekdayDates } from "./calendar-week";

describe("getMondayOf", () => {
  it("returns the same date when given a Monday", () => {
    expect(getMondayOf(new Date("2026-09-07T12:00:00Z"))).toBe("2026-09-07");
  });

  it("returns the preceding Monday when given a Thursday", () => {
    expect(getMondayOf(new Date("2026-09-10T12:00:00Z"))).toBe("2026-09-07");
  });

  it("returns the preceding Monday when given a Sunday", () => {
    expect(getMondayOf(new Date("2026-09-13T12:00:00Z"))).toBe("2026-09-07");
  });

  it("returns correct Monday near day boundary (catching timezone bug)", () => {
    // This instant is after midnight Monday in Copenhagen (UTC+2 in summer)
    // so it belongs to the week of Sept 7, not the previous week
    expect(getMondayOf(new Date("2026-09-06T23:00:00Z"))).toBe("2026-09-07");
  });
});

describe("addWeeks", () => {
  it("adds a week", () => {
    expect(addWeeks("2026-09-07", 1)).toBe("2026-09-14");
  });

  it("subtracts a week", () => {
    expect(addWeeks("2026-09-07", -1)).toBe("2026-08-31");
  });
});

describe("formatWeekLabel", () => {
  it("formats a week within the same month", () => {
    expect(formatWeekLabel("2026-09-07")).toBe("7.–13. september");
  });

  it("formats a week crossing month boundary with both months", () => {
    // Week of Aug 31 - Sep 6 should show both months
    const label = formatWeekLabel("2026-08-31");
    expect(label).toMatch(/aug/i);
    expect(label).toMatch(/sep/i);
    expect(label).toContain("31");
    expect(label).toContain("6");
  });
});

describe("weekdayDates", () => {
  it("returns Monday through Friday for a week", () => {
    expect(weekdayDates("2026-09-07")).toEqual([
      "2026-09-07",
      "2026-09-08",
      "2026-09-09",
      "2026-09-10",
      "2026-09-11",
    ]);
  });

  it("crosses a month boundary correctly", () => {
    expect(weekdayDates("2026-08-31")).toEqual([
      "2026-08-31",
      "2026-09-01",
      "2026-09-02",
      "2026-09-03",
      "2026-09-04",
    ]);
  });
});
