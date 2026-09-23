import { describe, it, expect } from "vitest";
import {
  copenhagenDateString,
  copenhagenMinutesSinceMidnight,
  formatCopenhagenTime,
  formatCopenhagenDayLabel,
  copenhagenGreeting,
  copenhagenDateTimeToUTC,
  formatRelativeCopenhagen,
} from "./time";

// Copenhagen is CET (UTC+1) in winter and CEST (UTC+2) during summer DST.
// DST in 2026 runs from 29 March to 25 October.

describe("copenhagenDateString", () => {
  it("uses the Copenhagen day, not the UTC day, in summer (CEST, UTC+2)", () => {
    // 22:30Z on 15 July is 00:30 on 16 July in Copenhagen
    expect(copenhagenDateString(new Date("2026-07-15T22:30:00Z"))).toBe("2026-07-16");
  });

  it("uses the Copenhagen day, not the UTC day, in winter (CET, UTC+1)", () => {
    // 23:30Z on 15 January is 00:30 on 16 January in Copenhagen
    expect(copenhagenDateString(new Date("2026-01-15T23:30:00Z"))).toBe("2026-01-16");
  });

  it("returns the same day for a mid-day instant", () => {
    expect(copenhagenDateString(new Date("2026-01-15T12:00:00Z"))).toBe("2026-01-15");
  });
});

describe("copenhagenMinutesSinceMidnight", () => {
  it("counts from Copenhagen midnight in summer (12:00Z is 14:00 CEST)", () => {
    expect(copenhagenMinutesSinceMidnight(new Date("2026-07-15T12:00:00Z"))).toBe(14 * 60);
  });

  it("counts from Copenhagen midnight in winter (12:00Z is 13:00 CET)", () => {
    expect(copenhagenMinutesSinceMidnight(new Date("2026-01-15T12:00:00Z"))).toBe(13 * 60);
  });

  it("wraps to 0 at Copenhagen midnight", () => {
    // 22:00Z on 15 July is 00:00 on 16 July in Copenhagen
    expect(copenhagenMinutesSinceMidnight(new Date("2026-07-15T22:00:00Z"))).toBe(0);
  });
});

describe("formatCopenhagenTime", () => {
  it("formats a summer instant in CEST (UTC+2)", () => {
    expect(formatCopenhagenTime(new Date("2026-07-15T05:02:00Z"))).toBe("07:02");
  });

  it("formats a winter instant in CET (UTC+1)", () => {
    expect(formatCopenhagenTime(new Date("2026-01-15T05:02:00Z"))).toBe("06:02");
  });

  it("zero-pads the hour past Copenhagen midnight", () => {
    expect(formatCopenhagenTime(new Date("2026-07-15T22:05:00Z"))).toBe("00:05");
  });
});

describe("formatCopenhagenDayLabel", () => {
  it("formats a Monday in September without trailing periods", () => {
    expect(formatCopenhagenDayLabel(new Date("2026-09-07T10:00:00Z"))).toBe("Man, 7. Sep");
  });

  it("formats a Thursday in January", () => {
    expect(formatCopenhagenDayLabel(new Date("2026-01-15T10:00:00Z"))).toBe("Tors, 15. Jan");
  });
});

describe("formatRelativeCopenhagen", () => {
  it("falls back to a formatted Danish day label, not a raw ISO date string, for anything older than yesterday", () => {
    const result = formatRelativeCopenhagen(new Date("2026-09-06T10:00:00Z"));
    expect(result).toBe(formatCopenhagenDayLabel(new Date("2026-09-06T10:00:00Z")));
    expect(result).not.toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("copenhagenGreeting", () => {
  it("says Godmorgen in the early morning", () => {
    // 06:00Z in January (CET, UTC+1) is 07:00 in Copenhagen
    expect(copenhagenGreeting(new Date("2026-01-15T06:00:00Z"))).toBe("Godmorgen");
  });

  it("says Goddag from mid-morning through the afternoon", () => {
    // 13:00Z in January is 14:00 in Copenhagen
    expect(copenhagenGreeting(new Date("2026-01-15T13:00:00Z"))).toBe("Goddag");
  });

  it("says Godaften in the evening, e.g. at 20:00", () => {
    // 19:00Z in January is 20:00 in Copenhagen
    expect(copenhagenGreeting(new Date("2026-01-15T19:00:00Z"))).toBe("Godaften");
  });

  it("says Godnat late at night", () => {
    // 01:00Z in January is 02:00 in Copenhagen
    expect(copenhagenGreeting(new Date("2026-01-15T01:00:00Z"))).toBe("Godnat");
  });

  it("switches from Godmorgen to Goddag exactly at 10:00 Copenhagen time", () => {
    expect(copenhagenGreeting(new Date("2026-01-15T08:59:00Z"))).toBe("Godmorgen"); // 09:59
    expect(copenhagenGreeting(new Date("2026-01-15T09:00:00Z"))).toBe("Goddag"); // 10:00
  });

  it("switches from Goddag to Godaften exactly at 18:00 Copenhagen time", () => {
    expect(copenhagenGreeting(new Date("2026-01-15T16:59:00Z"))).toBe("Goddag"); // 17:59
    expect(copenhagenGreeting(new Date("2026-01-15T17:00:00Z"))).toBe("Godaften"); // 18:00
  });
});

describe("copenhagenDateTimeToUTC", () => {
  it("converts a summer (CEST, UTC+2) wall-clock time to the correct UTC instant", () => {
    const result = copenhagenDateTimeToUTC("2026-07-15", "07:02");
    expect(result.toISOString()).toBe("2026-07-15T05:02:00.000Z");
  });

  it("converts a winter (CET, UTC+1) wall-clock time to the correct UTC instant", () => {
    const result = copenhagenDateTimeToUTC("2026-01-15", "07:02");
    expect(result.toISOString()).toBe("2026-01-15T06:02:00.000Z");
  });

  it("round-trips through copenhagenDateString/formatCopenhagenTime", () => {
    const result = copenhagenDateTimeToUTC("2026-09-07", "13:45");
    expect(copenhagenDateString(result)).toBe("2026-09-07");
    expect(formatCopenhagenTime(result)).toBe("13:45");
  });
});
