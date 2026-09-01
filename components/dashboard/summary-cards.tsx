import { Card } from "@/components/ui/card";

function formatHours(totalMinutes: number): string {
  const hours = totalMinutes / 60;
  return `${hours.toFixed(1).replace(".", ",")} t`;
}

interface SummaryCardsProps {
  onShiftCount: number;
  totalCarpenters: number;
  activeProjectsCount: number;
  totalMinutesToday: number;
  missingRegistrationsCount: number;
}

export function SummaryCards({
  onShiftCount,
  totalCarpenters,
  activeProjectsCount,
  totalMinutesToday,
  missingRegistrationsCount,
}: SummaryCardsProps) {
  const items = [
    { label: "Medarbejdere på arbejde", value: `${onShiftCount} / ${totalCarpenters}` },
    { label: "Aktive projekter", value: String(activeProjectsCount) },
    { label: "Timer i dag", value: formatHours(totalMinutesToday) },
    { label: "Manglende registreringer", value: String(missingRegistrationsCount) },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter">
      {items.map((item) => (
        <Card key={item.label} className="p-6">
          <p className="font-label-md text-label-md text-on-surface-variant uppercase mb-1">{item.label}</p>
          <p className="font-display text-display text-on-surface">{item.value}</p>
        </Card>
      ))}
    </div>
  );
}
