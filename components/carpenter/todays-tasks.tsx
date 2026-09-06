type TaskStatus = "not_started" | "in_progress" | "completed";

interface Task {
  id: number;
  title: string;
  status: TaskStatus;
}

const STATUS_ICON: Record<TaskStatus, string> = {
  completed: "check_circle",
  in_progress: "pending",
  not_started: "radio_button_unchecked",
};

// Read-only for the pilot: the mockup doesn't show interaction, and
// tap-to-toggle can reuse the existing updateTaskStatus action later if
// wanted (see components/carpenter/task-toggle-list.tsx for that pattern).
export function TodaysTasks({ tasks }: { tasks: Task[] }) {
  const completedCount = tasks.filter((t) => t.status === "completed").length;

  return (
    <section>
      <div className="flex items-center justify-between mb-4 px-1">
        <h3 className="font-title-lg text-title-lg text-on-surface">DAGENS OPGAVER</h3>
        {tasks.length > 0 && (
          <span className="font-label-md text-label-md font-semibold text-on-surface-variant">
            {completedCount} af {tasks.length}
          </span>
        )}
      </div>
      {tasks.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant px-1">Ingen opgaver for dette projekt.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {tasks.map((task) => {
            const rowClass =
              task.status === "completed"
                ? "flex items-center gap-3 bg-surface-container-lowest rounded-[14px] py-3.5 px-4 opacity-60"
                : task.status === "in_progress"
                  ? "flex items-center gap-3 bg-surface-container-lowest rounded-[14px] py-3.5 px-4 border-l-[3px] border-secondary shadow-[0_1px_3px_rgba(0,0,0,0.06)]"
                  : "flex items-center gap-3 bg-surface-container-lowest rounded-[14px] py-3.5 px-4";
            const iconClass =
              task.status === "completed"
                ? "material-symbols-outlined text-primary"
                : task.status === "in_progress"
                  ? "material-symbols-outlined text-secondary"
                  : "material-symbols-outlined text-outline";
            const labelClass =
              task.status === "completed"
                ? "font-body-md text-body-md text-on-surface-variant line-through"
                : task.status === "in_progress"
                  ? "font-body-md text-body-md text-on-surface font-medium"
                  : "font-body-md text-body-md text-on-surface";

            return (
              <div key={task.id} className={rowClass}>
                <span
                  className={iconClass}
                  style={task.status === "completed" ? { fontVariationSettings: "'FILL' 1" } : undefined}
                >
                  {STATUS_ICON[task.status]}
                </span>
                <span className={labelClass}>{task.title}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
