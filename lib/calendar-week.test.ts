import { describe, it, expect } from "vitest";
import { getMondayOf, addWeeks } from "./calendar-week";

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
});

describe("addWeeks", () => {
  it("adds a week", () => {
    expect(addWeeks("2026-09-07", 1)).toBe("2026-09-14");
  });

  it("subtracts a week", () => {
    expect(addWeeks("2026-09-07", -1)).toBe("2026-08-31");
  });
});
