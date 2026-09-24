import { notFound } from "next/navigation";
import Link from "next/link";
import { requireSession } from "@/lib/data/session";
import { getProjectDetail } from "@/lib/data/projects";
import { Badge } from "@/components/ui/badge";
import { CarpenterProjectTabs } from "@/components/carpenter/project-tabs";

const STATUS_LABELS: Record<string, string> = {
  planned: "Planlagt",
  active: "I gang",
  completed: "Afsluttet",
};

export default async function CarpenterProjectDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const projectId = Number(id);
  if (Number.isNaN(projectId)) notFound();

  const session = await requireSession();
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
      <div>
        {parent && (
          <Link
            href={`/mine-projekter/${parent.id}`}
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
      <CarpenterProjectTabs projectId={projectId} />
      {children}
    </div>
  );
}
