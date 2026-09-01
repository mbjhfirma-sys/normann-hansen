import { describe, it, expect } from "vitest";
import { applyMove } from "./calendar-dnd";

describe("applyMove", () => {
  it("updates only the matching entry's fields", () => {
    const entries = [
      { id: 1, userId: 10, date: "2026-09-07" },
      { id: 2, userId: 11, date: "2026-09-07" },
    ];
    const result = applyMove(entries, 1, { userId: 12, date: "2026-09-08" });
    expect(result).toEqual([
      { id: 1, userId: 12, date: "2026-09-08" },
      { id: 2, userId: 11, date: "2026-09-07" },
    ]);
  });

  it("leaves the array unchanged if no entry matches", () => {
    const entries = [{ id: 1, userId: 10, date: "2026-09-07" }];
    const result = applyMove(entries, 99, { userId: 12 });
    expect(result).toEqual(entries);
  });
});
