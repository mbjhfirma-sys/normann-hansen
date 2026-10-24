import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import type { DailyLogStatus } from "@/lib/data/time-entries";
import { TEAM_MEMBER_STATUS_LABELS, TEAM_MEMBER_STATUS_BADGE_CLASSES } from "@/lib/status-labels";

export interface Employee {
  id: number;
  name: string;
  avatarUrl: string | null;
  hiredYear: number;
  status: DailyLogStatus;
  currentProjectName: string | null;
  isExtraWork: boolean;
  totalMinutes: number;
  workedDays: boolean[];
}

export function EmployeeCard({ employee, weeklyHoursTarget }: { employee: Employee; weeklyHoursTarget: number }) {
  const weeklyTargetMinutes = weeklyHoursTarget * 60;
  const hours = Math.round(employee.totalMinutes / 60);
  const over = employee.totalMinutes > weeklyTargetMinutes;
  const pct = Math.min(100, Math.round((employee.totalMinutes / weeklyTargetMinutes) * 100));

  return (
    <Link href={`/medarbejdere/${employee.id}`}>
      <Card className="p-[18px] hover:shadow-md transition-shadow flex flex-col gap-3">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-3">
            <Avatar name={employee.name} imageUrl={employee.avatarUrl} size={44} />
            <div>
              <h3 className="font-title-lg text-title-lg text-on-surface">{employee.name}</h3>
              <p className="font-label-md text-[11.5px] text-on-surface-variant mt-px">Tømrer &middot; ansat {employee.hiredYear}</p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full font-label-md text-[10.5px] font-bold flex items-center gap-1.5 shrink-0 ${TEAM_MEMBER_STATUS_BADGE_CLASSES[employee.status]}`}
          >
            {TEAM_MEMBER_STATUS_LABELS[employee.status]}
          </span>
        </div>

        <p className="font-body-md text-[12px] text-on-surface-variant">
          {employee.currentProjectName ? (
            employee.isExtraWork ? (
              <>
                Ekstraarbejde: <span className="font-semibold text-on-surface">{employee.currentProjectName}</span> i dag
              </>
            ) : (
              <>
                På <span className="font-semibold text-on-surface">{employee.currentProjectName}</span> i dag
              </>
            )
          ) : (
            "Ikke tildelt i dag"
          )}
        </p>

        <div>
          <div className="flex justify-between font-label-md text-[11px] text-on-surface-variant mb-1">
            <span>Timer denne uge</span>
            <span>
              {hours}/{weeklyHoursTarget} t{over ? " ⚠" : ""}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-surface-container">
            <div className={`h-full rounded-full ${over ? "bg-error" : "bg-primary"}`} style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="flex justify-between items-center pt-2 border-t border-surface-variant">
          <span className="font-label-md text-[10.5px] text-outline">Ugens fremmøde</span>
          <div className="flex gap-[3px]">
            {employee.workedDays.map((worked, i) => (
              <span key={i} className={`w-1.5 h-1.5 rounded-sm ${worked ? "bg-[#0F7A3D]" : "bg-surface-container"}`} />
            ))}
          </div>
        </div>
      </Card>
    </Link>
  );
}
