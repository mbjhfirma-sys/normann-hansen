import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";

const PROJECT_STATUS_LABELS: Record<string, string> = {
  planned: "Planlagt",
  active: "I gang",
  completed: "Afsluttet",
};

/** Cards alternate between the primary and secondary accent, matching the mockup's two example cards. */
const ACCENTS = [
  {
    bar: "bg-primary",
    badgeBg: "bg-primary-container/20",
    badgeText: "text-primary",
    border: "hover:border-primary/50",
    arrowHover: "group-hover:bg-primary group-hover:text-on-primary group-hover:border-primary",
  },
  {
    bar: "bg-secondary",
    badgeBg: "bg-secondary-container/20",
    badgeText: "text-secondary",
    border: "hover:border-secondary/50",
    arrowHover: "group-hover:bg-secondary group-hover:text-on-secondary group-hover:border-secondary",
  },
] as const;

const AVATAR_STACK_LIMIT = 3;

interface TodayProjectsProps {
  projects: {
    id: number;
    name: string;
    address: string;
    status: string;
    employees: { id: number; name: string; avatarUrl: string | null }[];
    startTime: string;
    endTime: string;
  }[];
}

export function TodayProjects({ projects }: TodayProjectsProps) {
  return (
    <Card className="p-6">
      <div className="flex justify-between items-center mb-6 border-b border-surface-variant pb-4">
        <h3 className="font-title-lg text-title-lg text-on-surface flex items-center gap-2">
          <span className="material-symbols-outlined text-secondary">domain</span>
          DAGENS PROJEKTER
        </h3>
        <div className="flex gap-2">
          <button
            type="button"
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-variant transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">chevron_left</span>
          </button>
          <button
            type="button"
            className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-variant transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">chevron_right</span>
          </button>
        </div>
      </div>
      {projects.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen projekter planlagt i dag.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((project, index) => {
            const accent = ACCENTS[index % ACCENTS.length];
            const visibleEmployees = project.employees.slice(0, AVATAR_STACK_LIMIT);
            const overflow = project.employees.length - visibleEmployees.length;

            return (
              <Link
                key={project.id}
                href={`/projekter/${project.id}`}
                className={`block bg-surface rounded-xl p-5 border border-outline-variant ${accent.border} hover:shadow-sm transition-all relative overflow-hidden group`}
              >
                <div className={`absolute top-0 left-0 w-1 h-full ${accent.bar} group-hover:w-1.5 transition-all`} />
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <span
                      className={`inline-block px-2 py-1 ${accent.badgeBg} ${accent.badgeText} font-label-md text-[10px] uppercase rounded mb-2 font-bold tracking-wide`}
                    >
                      {PROJECT_STATUS_LABELS[project.status] ?? project.status}
                    </span>
                    <h4 className="font-title-lg text-title-lg text-on-surface leading-tight">{project.name}</h4>
                    <p className="font-body-md text-body-md text-on-surface-variant mt-1 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[16px]">location_on</span> {project.address}
                    </p>
                  </div>
                  <div
                    className={`w-8 h-8 rounded-full bg-surface-container flex items-center justify-center border border-outline-variant text-on-surface-variant transition-colors ${accent.arrowHover}`}
                  >
                    <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                  </div>
                </div>
                <div className="flex justify-between items-end border-t border-surface-variant pt-4 mt-2">
                  <div className="flex -space-x-2">
                    {visibleEmployees.map((employee) => (
                      <div key={employee.id} className="rounded-full border-2 border-surface overflow-hidden">
                        <Avatar name={employee.name} imageUrl={employee.avatarUrl} size={32} />
                      </div>
                    ))}
                    {overflow > 0 && (
                      <div className="w-8 h-8 rounded-full bg-surface-container border-2 border-surface flex items-center justify-center font-label-md text-[10px] font-bold text-on-surface-variant">
                        +{overflow}
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-label-md text-label-md text-on-surface-variant flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">schedule</span> {project.startTime} -{" "}
                      {project.endTime}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </Card>
  );
}
