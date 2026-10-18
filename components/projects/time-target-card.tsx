"use client";

import { useEffect, useRef, useState } from "react";
import { computeTimeBalance, computeBonusAmount } from "@/lib/time-balance";
import { Badge } from "@/components/ui/badge";
import { LiveBadge } from "@/components/ui/live-badge";

export const FLASH_DURATION_MS = 1500;

const KR_FORMAT = new Intl.NumberFormat("da-DK", { maximumFractionDigits: 0 });

function formatKr(amount: number): string {
  return `${KR_FORMAT.format(Math.round(amount))} kr`;
}

/** True for FLASH_DURATION_MS right after `value` changes from a prior render
 * (skipping the initial mount), so a live-refreshed number can draw the eye
 * instead of silently changing in the background. */
function useFlash(value: number): boolean {
  const mounted = useRef(false);
  const [flashing, setFlashing] = useState(false);

  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    setFlashing(true);
    const timeout = setTimeout(() => setFlashing(false), FLASH_DURATION_MS);
    return () => clearTimeout(timeout);
  }, [value]);

  return flashing;
}

function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(1).replace(".", ",");
}

function Stat({
  label,
  value,
  secondary,
  hint,
  flashing,
}: {
  label: string;
  value: string;
  secondary?: string;
  hint?: string;
  flashing: boolean;
}) {
  return (
    <div>
      <p className="font-label-md text-[11px] text-on-surface-variant uppercase">{label}</p>
      <p
        className={`font-body-md text-body-md text-on-surface font-semibold rounded transition-colors duration-700 ${flashing ? "bg-primary/10" : ""}`}
      >
        {value}
      </p>
      {secondary && <p className="font-label-md text-label-md text-on-surface-variant">{secondary}</p>}
      {hint && <p className="font-label-md text-[10px] text-on-surface-variant/70 leading-tight mt-0.5">{hint}</p>}
    </div>
  );
}

export function TimeTargetCard({
  projectName,
  targetMinutes,
  productionMinutes,
  extraMinutes,
  bonusRatePerHour,
  compact = false,
}: {
  /** The project/Etape/Blok this target applies to, by name - the target is
   * set once at a specific level of the hierarchy, so the card names it
   * explicitly rather than relying on the surrounding page for context. */
  projectName: string;
  targetMinutes: number | null;
  productionMinutes: number;
  extraMinutes: number;
  /** Company-wide kroner-per-hour rate (Indstillinger > Bonus), used to show
   * potential bonus hours as a kroner amount alongside the hours figure. */
  bonusRatePerHour: number;
  compact?: boolean;
}) {
  const targetFlash = useFlash(targetMinutes ?? 0);
  const productionFlash = useFlash(productionMinutes);
  const extraFlash = useFlash(extraMinutes);

  if (targetMinutes == null) return null;

  const balance = computeTimeBalance(targetMinutes, productionMinutes, extraMinutes);
  const badgeVariant = balance.timeBalanceMinutes > 0 ? "success" : balance.timeBalanceMinutes === 0 ? "neutral" : "error";
  const stateLabel =
    balance.timeBalanceMinutes > 0
      ? `${formatHours(balance.timeBalanceMinutes)} timer tilbage`
      : balance.timeBalanceMinutes === 0
        ? "På mål"
        : `${formatHours(balance.hoursOverTargetMinutes)} timer over tidsmål`;
  const barPct = Math.min(balance.percentUsed, 100);
  const barOver = balance.percentUsed >= 100;
  const bonusAmount = computeBonusAmount(balance.potentialBonusMinutes, bonusRatePerHour);

  return (
    <div className={`bg-surface-container-lowest border border-surface-variant rounded-xl ${compact ? "p-4" : "p-5"}`}>
      <div className="flex items-start justify-between mb-3 gap-3">
        <div>
          <p className="font-body-md text-body-md text-on-surface font-semibold">{projectName}</p>
          <div className="flex items-center gap-2 mt-0.5">
            <h4 className="font-label-md text-label-md text-on-surface-variant uppercase">Tidsmål</h4>
            <LiveBadge />
          </div>
        </div>
        <Badge variant={badgeVariant}>{stateLabel}</Badge>
      </div>

      <div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden mb-3">
        <div className={`h-full rounded-full ${barOver ? "bg-error" : "bg-primary"}`} style={{ width: `${barPct}%` }} />
      </div>

      <div className={`grid grid-cols-2 ${compact ? "" : "sm:grid-cols-4"} gap-3`}>
        <Stat label="Mål" value={`${formatHours(targetMinutes)} t`} flashing={targetFlash} />
        <Stat label="Brugt" value={`${formatHours(productionMinutes)} t`} flashing={productionFlash} />
        <Stat
          label="Potentiel bonus"
          value={`${formatHours(balance.potentialBonusMinutes)} timer`}
          secondary={formatKr(bonusAmount)}
          hint="Tilbage i budget, hvis stoppet nu"
          flashing={productionFlash}
        />
        {extraMinutes > 0 && <Stat label="Ekstraarbejde" value={`${formatHours(extraMinutes)} t`} flashing={extraFlash} />}
      </div>

      <p className="font-label-md text-label-md text-on-surface-variant mt-2">
        {balance.percentUsed.toFixed(1).replace(".", ",")}% brugt
      </p>
    </div>
  );
}
