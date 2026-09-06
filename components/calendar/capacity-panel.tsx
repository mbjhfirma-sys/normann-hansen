import { Card } from "@/components/ui/card";
import type { CapacityRow } from "@/lib/calendar-capacity";

function formatHours(minutes: number): string {
  return `${Math.round(minutes / 60)}`;
}

export function CapacityPanel({ rows, names }: { rows: CapacityRow[]; names: Map<number, string> }) {
  return (
    <Card className="p-4">
      <p className="font-label-md text-label-md text-on-surface font-bold mb-3">Ugens kapacitet</p>
      <div className="flex flex-col gap-2.5">
        {rows.map((row) => {
          const over = row.totalMinutes > row.targetMinutes;
          const under = row.totalMinutes < row.targetMinutes * 0.85;
          const pct = Math.min(100, (row.totalMinutes / row.targetMinutes) * 100);
          const barColor = over ? "bg-error" : under ? "bg-[#F6A309]" : "bg-primary";
          const labelColor = over ? "text-error font-bold" : under ? "text-[#B67300] font-bold" : "text-on-surface-variant";
          return (
            <div key={row.userId}>
              <div className="flex justify-between font-label-md text-label-md mb-1">
                <span className="text-on-surface">{names.get(row.userId) ?? ""}</span>
                <span className={labelColor}>
                  {formatHours(row.totalMinutes)}/{formatHours(row.targetMinutes)} t
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-surface-container">
                <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
        {rows.length === 0 && <p className="font-body-md text-body-md text-on-surface-variant">Ingen håndværkere.</p>}
      </div>
    </Card>
  );
}
