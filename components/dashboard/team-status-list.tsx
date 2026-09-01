import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import type { TeamMemberStatus } from "@/lib/data/time-entries";

const STATUS_LABELS: Record<TeamMemberStatus, string> = {
  working: "Arbejder",
  on_break: "Pause",
  not_started: "Ikke startet",
  finished: "Færdig",
  absent: "Fraværende",
};

const STATUS_DOT_CLASSES: Record<TeamMemberStatus, string> = {
  working: "bg-primary",
  on_break: "bg-primary/50",
  not_started: "bg-outline-variant",
  finished: "bg-outline",
  absent: "bg-error",
};

interface TeamStatusListProps {
  members: {
    user: { id: number; name: string; avatarUrl: string | null };
    status: TeamMemberStatus;
    currentProjectName: string | null;
    startTime: string | null;
  }[];
}

export function TeamStatusList({ members }: TeamStatusListProps) {
  return (
    <section>
      <h3 className="font-title-lg text-title-lg text-on-surface mb-4">Dagens hold</h3>
      <Card className="divide-y divide-surface-variant">
        {members.map((member) => (
          <div key={member.user.id} className="flex items-center gap-4 p-4">
            <Avatar name={member.user.name} imageUrl={member.user.avatarUrl} />
            <div className="flex-1">
              <p className="font-body-md text-body-md text-on-surface font-medium">{member.user.name}</p>
              <p className="font-label-md text-label-md text-on-surface-variant flex items-center gap-1.5">
                <span className={`w-1.5 h-1.5 rounded-full inline-block ${STATUS_DOT_CLASSES[member.status]}`} />
                {STATUS_LABELS[member.status]}
                {member.currentProjectName ? ` · ${member.currentProjectName}` : ""}
              </p>
            </div>
            {member.startTime && (
              <span className="font-label-md text-label-md text-on-surface-variant">{member.startTime} → Nu</span>
            )}
          </div>
        ))}
      </Card>
    </section>
  );
}
