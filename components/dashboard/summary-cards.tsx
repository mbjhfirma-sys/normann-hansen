function formatHoursValue(totalMinutes: number): string {
  const hours = totalMinutes / 60;
  return hours.toFixed(1).replace(".", ",");
}

interface SummaryCardsProps {
  loggedCount: number;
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
  "relative overflow-hidden bg-surface-container-lowest border border-surface-variant rounded-xl p-4 flex flex-col justify-between hover:-translate-y-0.5 hover:shadow-md transition-all duration-200";

function AccentBar({ color }: { color: string }) {
  return <div className={`absolute left-0 top-0 h-full w-[3px] ${color}`} aria-hidden="true" />;
}

function IconBadge({ icon, color }: { icon: string; color: string }) {
  return (
    <div className={`w-8 h-8 rounded-lg ${color} flex items-center justify-center shrink-0 mb-2`} aria-hidden="true">
      <span className="material-symbols-outlined text-[18px]">{icon}</span>
    </div>
  );
}

export function SummaryCards({
  loggedCount,
  totalCarpenters,
  activeProjectsCount,
  totalMinutesToday,
  missingRegistrationsCount,
}: SummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter">
      <div className={CARD_CLASSES}>
        <AccentBar color="bg-primary" />
        <IconBadge icon="group" color="bg-primary/10 text-primary" />
        <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Registreret timer i dag</p>
        <div className="flex items-baseline gap-1">
          <p className="font-title-lg text-title-lg font-bold text-on-surface">{loggedCount}</p>
          <span className="font-title-lg text-title-lg text-on-surface-variant font-medium">/ {totalCarpenters}</span>
        </div>
      </div>

      <div className={CARD_CLASSES}>
        <AccentBar color="bg-secondary" />
        <IconBadge icon="architecture" color="bg-secondary/10 text-secondary" />
        <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Aktive projekter</p>
        <p className="font-title-lg text-title-lg font-bold text-on-surface">{activeProjectsCount}</p>
      </div>

      <div className={CARD_CLASSES}>
        <AccentBar color="bg-tertiary" />
        <IconBadge icon="schedule" color="bg-tertiary/10 text-tertiary" />
        <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Timer i dag</p>
        <div className="flex items-baseline gap-1">
          <p className="font-title-lg text-title-lg font-bold text-on-surface">{formatHoursValue(totalMinutesToday)}</p>
          <span className="font-title-lg text-title-lg text-on-surface-variant font-medium">t</span>
        </div>
      </div>

      <div className={`${CARD_CLASSES} border-error/20`}>
        <AccentBar color="bg-error" />
        <IconBadge icon="priority_high" color="bg-error/10 text-error" />
        <p className="font-label-md text-label-md text-error font-bold uppercase mb-2">Manglende registreringer</p>
        <p className="font-title-lg text-title-lg font-bold text-error">{missingRegistrationsCount}</p>
      </div>
    </div>
  );
}
