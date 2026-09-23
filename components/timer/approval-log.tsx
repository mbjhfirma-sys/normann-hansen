import { formatRelativeCopenhagen } from "@/lib/time";
import { weekdayName } from "@/lib/calendar-week";

export interface TimeEntryActivityItem {
  id: number;
  action: "created" | "updated" | "approved" | "deleted";
  actorName: string;
  targetName: string;
  projectName: string;
  date: string;
  createdAt: Date;
}

function describe(item: TimeEntryActivityItem): string {
  const weekday = weekdayName(item.date);
  if (item.action === "created") return `oprettede en registrering for ${item.targetName} ${weekday}`;
  if (item.action === "approved") return `godkendte ${item.targetName}s registrering ${weekday}`;
  if (item.action === "deleted") return `slettede ${item.targetName}s registrering ${weekday}`;
  return `redigerede ${item.targetName}s registrering ${weekday}`;
}

export function ApprovalLog({ activity }: { activity: TimeEntryActivityItem[] }) {
  return (
    <div className="w-full lg:w-[270px] shrink-0 bg-surface-container-lowest rounded-xl border border-surface-variant p-4">
      <p className="font-label-md text-label-md text-on-surface font-bold mb-3 flex items-center gap-1.5">
        <span className="material-symbols-outlined text-[16px]">history</span>Godkendelseslog
      </p>
      <div className="flex flex-col gap-2.5">
        {activity.map((item) => (
          <div key={item.id} className="flex gap-2">
            <span className="font-label-md text-label-md text-outline w-8 shrink-0 pt-px">{formatRelativeCopenhagen(item.createdAt)}</span>
            <p className="font-body-md text-body-md text-on-surface leading-snug">
              <span className="font-semibold">{item.actorName}</span> {describe(item)}
            </p>
          </div>
        ))}
        {activity.length === 0 && <p className="font-body-md text-body-md text-on-surface-variant">Ingen aktivitet endnu.</p>}
      </div>
    </div>
  );
}
