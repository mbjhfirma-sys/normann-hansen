import { requireSession } from "@/lib/data/session";
import { getProjectDetail, getProjectAssignees } from "@/lib/data/projects";
import { listTasks } from "@/lib/data/tasks";

export default async function CarpenterProjectOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const projectId = Number(id);
  const session = await requireSession();

  const [project, assignees, tasks] = await Promise.all([
    getProjectDetail(session, projectId),
    getProjectAssignees(session, projectId),
    listTasks(session, projectId),
  ]);

  const completedCount = tasks.filter((t) => t.status === "completed").length;
  const progress = tasks.length === 0 ? 0 : Math.round((completedCount / tasks.length) * 100);

  return (
    <div className="space-y-section-gap">
      {project.description && <p className="font-body-md text-body-md text-on-surface">{project.description}</p>}

      <div>
        <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Periode</h4>
        <p className="font-body-md text-body-md text-on-surface">
          {project.startDate ?? "–"} til {project.endDate ?? "–"}
        </p>
      </div>

      <div>
        <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Team</h4>
        <p className="font-body-md text-body-md text-on-surface">
          {assignees.length > 0 ? assignees.map((a) => a.name).join(", ") : "Ingen tilknyttet"}
        </p>
      </div>

      <div>
        <h4 className="font-label-md text-label-md text-on-surface-variant uppercase mb-2">Fremgang</h4>
        <div className="w-full bg-surface-container h-2 rounded-full overflow-hidden max-w-md">
          <div className="bg-primary h-full rounded-full" style={{ width: `${progress}%` }} />
        </div>
        <p className="font-label-md text-label-md text-on-surface-variant mt-1">
          {completedCount} af {tasks.length} opgaver udført ({progress}%)
        </p>
      </div>
    </div>
  );
}
