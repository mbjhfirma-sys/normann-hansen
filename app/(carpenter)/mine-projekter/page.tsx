import { requireSession } from "@/lib/data/session";
import { listMyProjects } from "@/lib/data/projects";
import { ProjectCard } from "@/components/projects/project-card";
import { StatCard } from "@/components/projects/stat-card";

export default async function CarpenterProjectsPage() {
  const session = await requireSession();
  const projects = await listMyProjects(session);

  const activeCount = projects.filter((p) => p.status === "active").length;
  const plannedCount = projects.filter((p) => p.status === "planned").length;
  const completedCount = projects.filter((p) => p.status === "completed").length;

  return (
    <div className="space-y-section-gap">
      <div>
        <h2 className="font-headline-lg text-headline-lg text-on-surface">Projekter</h2>
        <p className="font-body-md text-body-md text-on-surface-variant mt-1">
          {projects.length} projekt{projects.length === 1 ? "" : "er"} tilknyttet dig
        </p>
      </div>

      {projects.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Du er ikke tilknyttet noget projekt endnu.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard icon="construction" label="I alt" value={projects.length} />
            <StatCard icon="bolt" label="I gang" value={activeCount} />
            <StatCard icon="event" label="Planlagt" value={plannedCount} />
            <StatCard icon="check_circle" label="Afsluttet" value={completedCount} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} basePath="/mine-projekter" />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
