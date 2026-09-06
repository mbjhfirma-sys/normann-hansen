import { Card } from "@/components/ui/card";
import { formatRelativeCopenhagen } from "@/lib/time";
import { weekdayName } from "@/lib/calendar-week";

export interface ScheduleActivityItem {
  id: number;
  action: "created" | "moved" | "deleted";
  actorName: string;
  targetName: string;
  projectName: string;
  date: string;
  startTime: string;
  createdAt: Date;
}

function describe(item: ScheduleActivityItem): { prefix: string; rest: string } {
  const weekday = weekdayName(item.date);
  if (item.action === "created") {
    return { prefix: item.actorName, rest: ` oprettede en vagt for ${item.targetName} ${weekday}` };
  }
  if (item.action === "moved") {
    return { prefix: item.actorName, rest: ` flyttede ${item.targetName} til ${weekday} kl. ${item.startTime.slice(0, 5)}` };
  }
  return { prefix: item.actorName, rest: ` fjernede en vagt for ${item.targetName} ${weekday}` };
}

export function ActivityLog({ activity }: { activity: ScheduleActivityItem[] }) {
  return (
    <Card className="p-4 flex-1 min-h-0 flex flex-col overflow-hidden">
      <p className="font-label-md text-label-md text-on-surface font-bold mb-3 flex items-center gap-1.5">
        <span className="material-symbols-outlined text-[16px]">history</span>Aktivitetslog
      </p>
      <div className="flex flex-col gap-2.5 overflow-y-auto">
        {activity.map((item) => {
          const { prefix, rest } = describe(item);
          return (
            <div key={item.id} className="flex gap-2">
              <span className="font-label-md text-label-md text-outline w-8 shrink-0 pt-px">{formatRelativeCopenhagen(item.createdAt)}</span>
              <p className="font-body-md text-body-md text-on-surface leading-snug">
                <span className="font-semibold">{prefix}</span>
                {rest}
              </p>
            </div>
          );
        })}
        {activity.length === 0 && <p className="font-body-md text-body-md text-on-surface-variant">Ingen aktivitet endnu.</p>}
      </div>
    </Card>
  );
}
