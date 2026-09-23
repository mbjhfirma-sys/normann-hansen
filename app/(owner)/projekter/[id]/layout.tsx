import { notFound } from "next/navigation";
import Link from "next/link";
import { requireOwnerSession } from "@/lib/data/session";
import { getProjectDetail } from "@/lib/data/projects";
import { Badge } from "@/components/ui/badge";
import { ProjectTabs } from "@/components/projects/project-tabs";
import { ProjectActionsMenu } from "@/components/projects/project-actions-menu";
import { EditProjectDialog } from "@/components/projects/edit-project-dialog";

const STATUS_LABELS: Record<string, string> = {
  planned: "Planlagt",
  active: "I gang",
  completed: "Afsluttet",
};

export default async function ProjectDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const projectId = Number(id);
  if (Number.isNaN(projectId)) notFound();

  const session = await requireOwnerSession();
  let project;
  let parent;
  try {
    project = await getProjectDetail(session, projectId);
    parent = project.parentProjectId != null ? await getProjectDetail(session, project.parentProjectId) : null;
  } catch {
    notFound();
  }

  return (
    <div className="space-y-section-gap">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          {parent && (
            <Link
              href={`/projekter/${parent.id}`}
              className="font-label-md text-label-md text-on-surface-variant hover:text-primary inline-flex items-center gap-1 mb-1"
            >
              <span className="material-symbols-outlined text-[16px]">subdirectory_arrow_right</span>
              Del af {parent.name}
            </Link>
          )}
          <h2 className="font-headline-lg text-headline-lg text-on-surface">{project.name}</h2>
          <p className="font-body-lg text-body-lg text-on-surface-variant mt-1">{project.address}</p>
          <Badge variant={project.status === "active" ? "primary" : "neutral"} className="mt-2">
            {STATUS_LABELS[project.status]}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <EditProjectDialog
            projectId={projectId}
            name={project.name}
            address={project.address}
            description={project.description}
            startDate={project.startDate}
            endDate={project.endDate}
          />
          <ProjectActionsMenu projectId={projectId} status={project.status} />
        </div>
      </div>
      <ProjectTabs projectId={projectId} />
      {children}
    </div>
  );
}
