import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import type { TeamMemberStatus } from "@/lib/data/time-entries";
import { TEAM_MEMBER_STATUS_LABELS, TEAM_MEMBER_STATUS_DOT_CLASSES } from "@/lib/status-labels";

interface Employee {
  id: number;
  name: string;
  avatarUrl: string | null;
  status: TeamMemberStatus;
  currentProjectName: string | null;
  totalMinutes: number;
}

function formatHours(totalMinutes: number): string {
  const hours = totalMinutes / 60;
  return `${hours.toFixed(1).replace(".", ",")} timer denne uge`;
}

export function EmployeeCard({ employee }: { employee: Employee }) {
  return (
    <Link href={`/medarbejdere/${employee.id}`}>
      <Card className="p-6 hover:shadow-md transition-shadow">
        <div className="flex items-center gap-3 mb-4">
          <Avatar name={employee.name} imageUrl={employee.avatarUrl} size={48} />
          <div>
            <h3 className="font-title-lg text-title-lg text-on-surface">{employee.name}</h3>
            <p className="font-label-md text-label-md text-on-surface-variant">Tømrer</p>
          </div>
        </div>
        <p className="font-body-md text-body-md text-on-surface-variant flex items-center gap-1.5 mb-1">
          <span className={`w-1.5 h-1.5 rounded-full inline-block ${TEAM_MEMBER_STATUS_DOT_CLASSES[employee.status]}`} />
          {TEAM_MEMBER_STATUS_LABELS[employee.status]}
          {employee.currentProjectName ? ` · ${employee.currentProjectName}` : ""}
        </p>
        <p className="font-label-md text-label-md text-on-surface-variant">{formatHours(employee.totalMinutes)}</p>
      </Card>
    </Link>
  );
}
