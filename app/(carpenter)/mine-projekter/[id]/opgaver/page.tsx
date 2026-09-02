import { requireSession } from "@/lib/data/session";
import { listTasks } from "@/lib/data/tasks";
import { TaskToggleList } from "@/components/carpenter/task-toggle-list";
import { toggleTaskStatusAction } from "./actions";

export default async function CarpenterProjectTasksPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireSession();
  const tasks = await listTasks(session, projectId);

  return <TaskToggleList projectId={projectId} initialTasks={tasks} onToggle={toggleTaskStatusAction} />;
}
