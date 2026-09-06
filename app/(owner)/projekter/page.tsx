import { requireOwnerSession } from "@/lib/data/session";
import { getProjectsOverview } from "@/lib/data/projects";
import { getMondayOf } from "@/lib/calendar-week";
import { ProjectsListClient } from "@/components/projects/projects-list-client";

export default async function ProjectsPage() {
  const session = await requireOwnerSession();
  const weekStart = getMondayOf(new Date());
  const projects = await getProjectsOverview(session, weekStart);
  return <ProjectsListClient projects={projects} />;
}
