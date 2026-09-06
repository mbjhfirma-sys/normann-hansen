import { Card } from "@/components/ui/card";
import type { ActivityItem } from "@/lib/data/dashboard";

export function LiveActivity({ items }: { items: ActivityItem[] }) {
  return (
    <Card className="p-[18px]">
      <div className="flex justify-between items-center mb-3">
        <span className="text-[14px] font-bold text-on-surface">Live aktivitet</span>
        <span className="flex items-center gap-1.5 text-[11px] text-[#00875A] font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-[#00875A]" />
          Opdateres live
        </span>
      </div>
      {items.length === 0 ? (
        <p className="text-[12.5px] text-on-surface-variant">Ingen aktivitet endnu.</p>
      ) : (
        <div className="flex flex-col">
          {items.map((item) => (
            <div key={item.id} className="flex gap-3 py-[9px] border-t border-surface-variant first:border-t-0">
              <span className="text-[11px] text-on-surface-variant w-10 shrink-0">{item.timeLabel}</span>
              <span className="text-[12.5px] text-on-surface">{item.message}</span>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
