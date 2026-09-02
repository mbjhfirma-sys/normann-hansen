import { requireSession } from "@/lib/data/session";
import { listMyProjects } from "@/lib/data/projects";
import { ProjectCard } from "@/components/projects/project-card";

export default async function CarpenterProjectsPage() {
  const session = await requireSession();
  const projects = await listMyProjects(session);

  return (
    <div className="space-y-gutter">
      <h2 className="font-headline-lg text-headline-lg text-on-surface">Projekter</h2>
      {projects.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Du er ikke tilknyttet noget projekt endnu.</p>
      ) : (
        <div className="space-y-gutter">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} basePath="/mine-projekter" />
          ))}
        </div>
      )}
    </div>
  );
}
