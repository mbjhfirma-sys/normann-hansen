import { requireOwnerSession } from "@/lib/data/session";
import { listProjects } from "@/lib/data/projects";
import { ProjectsListClient } from "@/components/projects/projects-list-client";

export default async function ProjectsPage() {
  const session = await requireOwnerSession();
  const projects = await listProjects(session);
  return <ProjectsListClient projects={projects} />;
}
