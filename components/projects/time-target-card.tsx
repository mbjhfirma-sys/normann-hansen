import { computeTimeBalance } from "@/lib/time-balance";
import { Badge } from "@/components/ui/badge";

function formatHours(minutes: number): string {
  return (minutes / 60).toFixed(1).replace(".", ",");
}

export function TimeTargetCard({
  targetMinutes,
  productionMinutes,
  extraMinutes,
  compact = false,
}: {
  targetMinutes: number | null;
  productionMinutes: number;
  extraMinutes: number;
  compact?: boolean;
}) {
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

  return (
    <div className={`bg-surface-container-lowest border border-surface-variant rounded-xl ${compact ? "p-4" : "p-5"}`}>
      <div className="flex items-center justify-between mb-3">
        <h4 className="font-label-md text-label-md text-on-surface-variant uppercase">Tidsmål</h4>
        <Badge variant={badgeVariant}>{stateLabel}</Badge>
      </div>

      <div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden mb-3">
        <div className={`h-full rounded-full ${barOver ? "bg-error" : "bg-primary"}`} style={{ width: `${barPct}%` }} />
      </div>

      <div className={`grid grid-cols-2 ${compact ? "" : "sm:grid-cols-4"} gap-3`}>
        <div>
          <p className="font-label-md text-[11px] text-on-surface-variant uppercase">Mål</p>
          <p className="font-body-md text-body-md text-on-surface font-semibold">{formatHours(targetMinutes)} t</p>
        </div>
        <div>
          <p className="font-label-md text-[11px] text-on-surface-variant uppercase">Brugt</p>
          <p className="font-body-md text-body-md text-on-surface font-semibold">{formatHours(productionMinutes)} t</p>
        </div>
        <div>
          <p className="font-label-md text-[11px] text-on-surface-variant uppercase">Potentiel bonus</p>
          <p className="font-body-md text-body-md text-on-surface font-semibold">{formatHours(balance.potentialBonusMinutes)} timer</p>
        </div>
        {extraMinutes > 0 && (
          <div>
            <p className="font-label-md text-[11px] text-on-surface-variant uppercase">Ekstraarbejde</p>
            <p className="font-body-md text-body-md text-on-surface font-semibold">{formatHours(extraMinutes)} t</p>
          </div>
        )}
      </div>

      <p className="font-label-md text-label-md text-on-surface-variant mt-2">
        {balance.percentUsed.toFixed(1).replace(".", ",")}% brugt
      </p>
    </div>
  );
}
