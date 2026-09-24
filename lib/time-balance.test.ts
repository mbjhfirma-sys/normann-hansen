import { describe, it, expect } from "vitest";
import { computeTimeBalance, computeBonusAmount } from "./time-balance";

const TARGET = 200 * 60; // 200h target, in minutes

describe("computeTimeBalance", () => {
  it("returns a positive balance and equal potential bonus when under target", () => {
    const result = computeTimeBalance(TARGET, 50 * 60, 0);
    expect(result.timeBalanceMinutes).toBe(150 * 60);
    expect(result.potentialBonusMinutes).toBe(150 * 60);
    expect(result.hoursOverTargetMinutes).toBe(0);
  });

  it("halves correctly at 150h worked", () => {
    const result = computeTimeBalance(TARGET, 150 * 60, 0);
    expect(result.timeBalanceMinutes).toBe(50 * 60);
    expect(result.potentialBonusMinutes).toBe(50 * 60);
    expect(result.hoursOverTargetMinutes).toBe(0);
  });

  it("handles a half-hour margin under target (199.5h)", () => {
    const result = computeTimeBalance(TARGET, 199.5 * 60, 0);
    expect(result.timeBalanceMinutes).toBe(30);
    expect(result.potentialBonusMinutes).toBe(30);
    expect(result.hoursOverTargetMinutes).toBe(0);
  });

  it("is exactly zero when production equals target", () => {
    const result = computeTimeBalance(TARGET, 200 * 60, 0);
    expect(result.timeBalanceMinutes).toBe(0);
    expect(result.potentialBonusMinutes).toBe(0);
    expect(result.hoursOverTargetMinutes).toBe(0);
  });

  it("goes negative past target instead of clamping at zero (200.5h)", () => {
    const result = computeTimeBalance(TARGET, 200.5 * 60, 0);
    expect(result.timeBalanceMinutes).toBe(-30);
    expect(result.potentialBonusMinutes).toBe(0);
    expect(result.hoursOverTargetMinutes).toBe(30);
  });

  it("reports 15h over target at 215h worked", () => {
    const result = computeTimeBalance(TARGET, 215 * 60, 0);
    expect(result.timeBalanceMinutes).toBe(-15 * 60);
    expect(result.potentialBonusMinutes).toBe(0);
    expect(result.hoursOverTargetMinutes).toBe(15 * 60);
  });

  it("reports 50h over target at 250h worked", () => {
    const result = computeTimeBalance(TARGET, 250 * 60, 0);
    expect(result.timeBalanceMinutes).toBe(-50 * 60);
    expect(result.potentialBonusMinutes).toBe(0);
    expect(result.hoursOverTargetMinutes).toBe(50 * 60);
  });

  describe("extra work hours never change the balance", () => {
    const cases: [label: string, workedHours: number][] = [
      ["50h", 50],
      ["150h", 150],
      ["199.5h", 199.5],
      ["200h", 200],
      ["200.5h", 200.5],
      ["215h", 215],
      ["250h", 250],
    ];

    for (const [label, workedHours] of cases) {
      it(`${label} worked: +20h extra work leaves balance/bonus/over-target unchanged`, () => {
        const withoutExtra = computeTimeBalance(TARGET, workedHours * 60, 0);
        const withExtra = computeTimeBalance(TARGET, workedHours * 60, 20 * 60);
        expect(withExtra.timeBalanceMinutes).toBe(withoutExtra.timeBalanceMinutes);
        expect(withExtra.potentialBonusMinutes).toBe(withoutExtra.potentialBonusMinutes);
        expect(withExtra.hoursOverTargetMinutes).toBe(withoutExtra.hoursOverTargetMinutes);
      });
    }
  });

  it("sums production and extra work into totalActualMinutes, per the extra-work example", () => {
    // Target 200h, production 215h, extra 12h -> total actual 227h.
    const result = computeTimeBalance(200 * 60, 215 * 60, 12 * 60);
    expect(result.totalActualMinutes).toBe(227 * 60);
    expect(result.timeBalanceMinutes).toBe(-15 * 60);
    expect(result.hoursOverTargetMinutes).toBe(15 * 60);
    expect(result.potentialBonusMinutes).toBe(0);
  });

  it("does NOT subtract extra work from target when computing balance (the 200-195=5 trap)", () => {
    // Target 200h, production 170h, extra 25h. Correct balance is 200-170=+30,
    // never 200-(170+25)=+5.
    const result = computeTimeBalance(200 * 60, 170 * 60, 25 * 60);
    expect(result.timeBalanceMinutes).toBe(30 * 60);
    expect(result.potentialBonusMinutes).toBe(30 * 60);
  });

  it("computes an uncapped percentUsed beyond 100", () => {
    const result = computeTimeBalance(TARGET, 215 * 60, 0);
    expect(result.percentUsed).toBeCloseTo(107.5, 5);
  });

  it("reports 0% used for a zero-or-negative target instead of NaN/Infinity (a real division by zero otherwise)", () => {
    expect(computeTimeBalance(0, 0, 0).percentUsed).toBe(0);
    expect(computeTimeBalance(0, 120, 0).percentUsed).toBe(0);
  });
});

describe("computeBonusAmount", () => {
  it("multiplies potential bonus hours by the rate per hour", () => {
    // 35h potential bonus at 25 kr/hour -> 875 kr.
    expect(computeBonusAmount(35 * 60, 25)).toBe(875);
  });

  it("is zero when there is no potential bonus (on target or over)", () => {
    expect(computeBonusAmount(0, 25)).toBe(0);
  });

  it("handles a fractional-hour bonus", () => {
    // 0.5h potential bonus at 25 kr/hour -> 12.5 kr.
    expect(computeBonusAmount(30, 25)).toBe(12.5);
  });

  it("handles a non-integer rate", () => {
    expect(computeBonusAmount(60, 22.5)).toBe(22.5);
  });
});
