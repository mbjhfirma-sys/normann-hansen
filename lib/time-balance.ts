export type TimeBalance = {
  targetMinutes: number;
  productionMinutes: number;
  extraMinutes: number;
  totalActualMinutes: number;
  timeBalanceMinutes: number;
  potentialBonusMinutes: number;
  hoursOverTargetMinutes: number;
  percentUsed: number;
};

/**
 * targetMinutes - productionMinutes, signed and unclamped so it keeps
 * counting past zero instead of stopping there. extraMinutes never enters
 * this formula - it only contributes to totalActualMinutes - so extra work
 * can never move the balance either direction.
 */
export function computeTimeBalance(targetMinutes: number, productionMinutes: number, extraMinutes: number): TimeBalance {
  const timeBalanceMinutes = targetMinutes - productionMinutes;
  return {
    targetMinutes,
    productionMinutes,
    extraMinutes,
    totalActualMinutes: productionMinutes + extraMinutes,
    timeBalanceMinutes,
    potentialBonusMinutes: Math.max(timeBalanceMinutes, 0),
    hoursOverTargetMinutes: Math.max(-timeBalanceMinutes, 0),
    percentUsed: targetMinutes > 0 ? (productionMinutes / targetMinutes) * 100 : 0,
  };
}

/** Potential bonus hours converted to kroner at the company's configured
 * rate. Always based on potentialBonusMinutes (already clamped to 0 once
 * over target), never the raw signed balance - so this is 0, not negative,
 * once the target is exceeded. */
export function computeBonusAmount(potentialBonusMinutes: number, ratePerHour: number): number {
  return (potentialBonusMinutes / 60) * ratePerHour;
}
