import { Card } from "@/components/ui/card";

function formatHoursValue(totalMinutes: number): string {
  const hours = totalMinutes / 60;
  return hours.toFixed(1).replace(".", ",");
}

interface SummaryCardsProps {
  onShiftCount: number;
  totalCarpenters: number;
  activeProjectsCount: number;
  totalMinutesToday: number;
  missingRegistrationsCount: number;
}

const CARD_CLASSES = "p-6 flex flex-col justify-between hover:shadow-md transition-shadow relative overflow-hidden group";

export function SummaryCards({
  onShiftCount,
  totalCarpenters,
  activeProjectsCount,
  totalMinutesToday,
  missingRegistrationsCount,
}: SummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter">
      <Card className={CARD_CLASSES}>
        <div className="absolute -right-4 -top-4 w-24 h-24 bg-primary/5 rounded-full blur-xl group-hover:bg-primary/10 transition-colors" />
        <div>
          <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-1 flex items-center gap-2">
            <span className="material-symbols-outlined text-[16px]">engineering</span>
            Medarbejdere på arbejde
          </p>
          <div className="flex items-baseline gap-2">
            <h3 className="font-display text-display text-on-surface">{onShiftCount}</h3>
            <span className="font-title-lg text-title-lg text-outline">/ {totalCarpenters}</span>
          </div>
        </div>
      </Card>

      <Card className={CARD_CLASSES}>
        <div className="absolute -right-4 -top-4 w-24 h-24 bg-secondary/5 rounded-full blur-xl group-hover:bg-secondary/10 transition-colors" />
        <div>
          <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-1 flex items-center gap-2">
            <span className="material-symbols-outlined text-[16px]">domain</span>
            Aktive projekter
          </p>
          <h3 className="font-display text-display text-on-surface">{activeProjectsCount}</h3>
        </div>
      </Card>

      <Card className={CARD_CLASSES}>
        <div className="absolute -right-4 -top-4 w-24 h-24 bg-tertiary/5 rounded-full blur-xl group-hover:bg-tertiary/10 transition-colors" />
        <div>
          <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-1 flex items-center gap-2">
            <span className="material-symbols-outlined text-[16px]">timer</span>
            Timer i dag
          </p>
          <div className="flex items-baseline gap-1">
            <h3 className="font-display text-display text-on-surface">{formatHoursValue(totalMinutesToday)}</h3>
            <span className="font-title-lg text-title-lg text-on-surface-variant">t</span>
          </div>
        </div>
      </Card>

      {/* Not using the shared Card component here: it needs a red-tinted border
          (border-error/20) instead of Card's hardcoded border-surface-variant,
          and Card's className merge is plain string concatenation (no
          tailwind-merge in this project), so appending an overriding border
          color is not guaranteed to win the cascade. */}
      <div className={`bg-surface-container-lowest rounded-xl shadow-sm border border-error/20 ${CARD_CLASSES}`}>
        <div className="absolute -right-4 -top-4 w-24 h-24 bg-error/5 rounded-full blur-xl group-hover:bg-error/10 transition-colors" />
        <div>
          <p className="font-label-md text-label-md text-error uppercase mb-1 flex items-center gap-2 font-bold">
            <span className="material-symbols-outlined text-[16px]">warning</span>
            Manglende registreringer
          </p>
          <h3 className="font-display text-display text-error">{missingRegistrationsCount}</h3>
        </div>
      </div>
    </div>
  );
}
