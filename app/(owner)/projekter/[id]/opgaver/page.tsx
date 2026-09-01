import { requireOwnerSession } from "@/lib/data/session";
import { listTasks } from "@/lib/data/tasks";
import { TaskList } from "@/components/projects/task-list";

export default async function ProjectTasksPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireOwnerSession();
  const tasks = await listTasks(session, projectId);

  return <TaskList projectId={projectId} initialTasks={tasks} />;
}
