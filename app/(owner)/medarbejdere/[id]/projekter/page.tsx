import { requireOwnerSession } from "@/lib/data/session";
import { getEmployeeProjects } from "@/lib/data/users";
import { ProjectCard } from "@/components/projects/project-card";

export default async function EmployeeProjectsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const employeeId = Number(id);
  const session = await requireOwnerSession();
  const projects = await getEmployeeProjects(session, employeeId);

  return (
    <div className="space-y-gutter">
      {projects.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen tilknyttede projekter.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter">
          {projects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </div>
  );
}
