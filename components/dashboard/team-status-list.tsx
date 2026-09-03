import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import type { TeamMemberStatus } from "@/lib/data/time-entries";
import { TEAM_MEMBER_STATUS_LABELS as STATUS_LABELS, TEAM_MEMBER_STATUS_DOT_CLASSES } from "@/lib/status-labels";

// Dashboard-only override: the mockup renders "Pause" status dots with
// bg-tertiary (the same treatment the carpenter side's own on_break state
// uses in components/carpenter/status-card.tsx), but the shared
// TEAM_MEMBER_STATUS_DOT_CLASSES constant still maps on_break to the older
// bg-primary/50 because Medarbejdere (out of this pilot's scope) depends on
// that value unchanged. Override on_break locally here rather than touching
// lib/status-labels.ts.
const STATUS_DOT_CLASSES: Record<TeamMemberStatus, string> = {
  ...TEAM_MEMBER_STATUS_DOT_CLASSES,
  on_break: "bg-tertiary",
};

interface TeamStatusListProps {
  members: {
    user: { id: number; name: string; avatarUrl: string | null };
    status: TeamMemberStatus;
    currentProjectName: string | null;
    startTime: string | null;
    scheduledStart: string | null;
  }[];
}

export function TeamStatusList({ members }: TeamStatusListProps) {
  return (
    <Card className="p-6">
      <div className="flex justify-between items-center mb-6 border-b border-surface-variant pb-4">
        <h3 className="font-title-lg text-title-lg text-on-surface flex items-center gap-2">
          <span className="material-symbols-outlined text-primary">groups</span>
          DAGENS HOLD
        </h3>
        <Link
          href="/medarbejdere"
          className="text-primary hover:text-primary-container font-label-md text-label-md font-bold uppercase tracking-wider transition-colors"
        >
          Se Alle
        </Link>
      </div>
      <div className="flex flex-col gap-2">
        {members.map((member) => {
          const dimmed = member.status === "not_started" || member.status === "absent";
          const dotClass = STATUS_DOT_CLASSES[member.status];
          const isActive = member.status === "working" || member.status === "on_break";

          return (
            <div
              key={member.user.id}
              className="flex items-center justify-between p-3 rounded-lg hover:bg-surface-container-low transition-colors border border-transparent hover:border-surface-variant"
            >
              <div className={`flex items-center gap-4 ${dimmed ? "opacity-60" : ""}`}>
                <div className="relative">
                  <Avatar name={member.user.name} imageUrl={member.user.avatarUrl} size={40} />
                  <div
                    className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-surface-container-lowest ${dotClass}`}
                  />
                </div>
                <div>
                  <p className="font-body-md text-body-md font-bold text-on-surface">{member.user.name}</p>
                  <p className="font-label-md text-label-md text-on-surface-variant flex items-center gap-1">
                    <span className={`w-1.5 h-1.5 rounded-full inline-block ${dotClass}`} />
                    {STATUS_LABELS[member.status]}
                    {member.currentProjectName ? ` • ${member.currentProjectName}` : ""}
                  </p>
                </div>
              </div>
              <div className={`text-right ${dimmed ? "opacity-60" : ""}`}>
                {isActive && member.startTime ? (
                  <p className="font-body-md text-body-md text-on-surface font-medium">
                    {member.startTime}
                    <span className="material-symbols-outlined text-[14px] align-middle text-on-surface-variant mx-1">
                      arrow_right_alt
                    </span>
                    Nu
                  </p>
                ) : dimmed && member.scheduledStart ? (
                  <p className="font-label-md text-label-md text-outline">Planlagt: {member.scheduledStart}</p>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
