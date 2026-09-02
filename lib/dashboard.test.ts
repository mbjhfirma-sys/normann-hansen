import { describe, it, expect } from "vitest";
import { buildScheduledStartByUserId } from "./dashboard";

describe("buildScheduledStartByUserId", () => {
  it("picks the earliest startTime for a user with two entries, regardless of input order", () => {
    // Simulates the half-day-split scenario: a carpenter scheduled at two
    // projects the same day. getWeekSchedule has no .orderBy(), so the row
    // order Postgres returns is unspecified — the map must resolve to the
    // earliest startTime no matter which row is seen first.
    const laterFirst = buildScheduledStartByUserId([
      { userId: 1, startTime: "13:00" },
      { userId: 1, startTime: "07:00" },
    ]);
    expect(laterFirst.get(1)).toBe("07:00");

    const earlierFirst = buildScheduledStartByUserId([
      { userId: 1, startTime: "07:00" },
      { userId: 1, startTime: "13:00" },
    ]);
    expect(earlierFirst.get(1)).toBe("07:00");
  });

  it("keeps each user's earliest startTime independently when multiple users have multiple entries", () => {
    const map = buildScheduledStartByUserId([
      { userId: 1, startTime: "13:00" },
      { userId: 2, startTime: "09:30" },
      { userId: 1, startTime: "07:00" },
      { userId: 2, startTime: "08:00" },
    ]);
    expect(map.get(1)).toBe("07:00");
    expect(map.get(2)).toBe("08:00");
  });

  it("returns a single entry unchanged", () => {
    const map = buildScheduledStartByUserId([{ userId: 5, startTime: "10:15" }]);
    expect(map.get(5)).toBe("10:15");
  });

  it("returns an empty map for no entries", () => {
    const map = buildScheduledStartByUserId([]);
    expect(map.size).toBe(0);
  });
});
