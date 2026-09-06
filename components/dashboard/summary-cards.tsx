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

// No sparkline: the mockup shows a small trend line per card, but this app
// has no historical snapshot of these metrics to draw a real one from — a
// fabricated squiggle next to a real number would misrepresent the data, so
// it's omitted rather than invented.
const CARD_CLASSES =
  "bg-surface-container-lowest border border-surface-variant rounded-xl p-4 flex flex-col justify-between";

export function SummaryCards({
  onShiftCount,
  totalCarpenters,
  activeProjectsCount,
  totalMinutesToday,
  missingRegistrationsCount,
}: SummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter">
      <div className={CARD_CLASSES}>
        <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Medarbejdere på arbejde</p>
        <div className="flex items-baseline gap-1">
          <p className="font-title-lg text-title-lg font-bold text-on-surface">{onShiftCount}</p>
          <span className="font-title-lg text-title-lg text-on-surface-variant font-medium">/ {totalCarpenters}</span>
        </div>
      </div>

      <div className={CARD_CLASSES}>
        <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Aktive projekter</p>
        <p className="font-title-lg text-title-lg font-bold text-on-surface">{activeProjectsCount}</p>
      </div>

      <div className={CARD_CLASSES}>
        <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Timer i dag</p>
        <div className="flex items-baseline gap-1">
          <p className="font-title-lg text-title-lg font-bold text-on-surface">{formatHoursValue(totalMinutesToday)}</p>
          <span className="font-title-lg text-title-lg text-on-surface-variant font-medium">t</span>
        </div>
      </div>

      <div className={`${CARD_CLASSES} border-error/20`}>
        <p className="font-label-md text-label-md text-error font-bold uppercase mb-2">Manglende registreringer</p>
        <p className="font-title-lg text-title-lg font-bold text-error">{missingRegistrationsCount}</p>
      </div>
    </div>
  );
}
