"use client";

import { useState, useTransition } from "react";
import { useToast } from "@/components/ui/toast";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/projects/stat-card";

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

const STATUS_LABEL: Record<TaskStatus, string> = {
  completed: "Fuldført",
  in_progress: "I gang",
  not_started: "Ikke startet",
};

const STATUS_BADGE_VARIANT: Record<TaskStatus, "success" | "primary" | "neutral"> = {
  completed: "success",
  in_progress: "primary",
  not_started: "neutral",
};

const STATUS_ACCENT: Record<TaskStatus, string> = {
  completed: "border-l-[#137333]",
  in_progress: "border-l-primary",
  not_started: "border-l-outline-variant",
};

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = {
  not_started: "in_progress",
  in_progress: "completed",
  completed: "not_started",
};

export function TaskToggleList({
  projectId,
  initialTasks,
  onToggle,
}: {
  projectId: number;
  initialTasks: Task[];
  onToggle: (projectId: number, taskId: number, status: TaskStatus) => Promise<void>;
}) {
  const [tasks, setTasks] = useState(initialTasks);
  const [, startTransition] = useTransition();
  const { showToast } = useToast();

  function handleToggle(task: Task) {
    const previous = tasks;
    const nextStatus = NEXT_STATUS[task.status];
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)));
    startTransition(async () => {
      try {
        await onToggle(projectId, task.id, nextStatus);
      } catch {
        setTasks(previous);
        showToast("Kunne ikke opdatere opgaven", "error");
      }
    });
  }

  const completedCount = tasks.filter((t) => t.status === "completed").length;
  const inProgressCount = tasks.filter((t) => t.status === "in_progress").length;
  const notStartedCount = tasks.filter((t) => t.status === "not_started").length;

  return (
    <div className="space-y-gutter">
      {tasks.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard icon="checklist" label="Opgaver i alt" value={tasks.length} />
          <StatCard icon="check_circle" label="Fuldført" value={completedCount} />
          <StatCard icon="pending" label="I gang" value={inProgressCount} />
          <StatCard icon="radio_button_unchecked" label="Ikke startet" value={notStartedCount} />
        </div>
      )}

      {tasks.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">Ingen opgaver endnu.</p>
      ) : (
        <div className="space-y-2">
          {tasks.map((task) => (
            <button
              key={task.id}
              onClick={() => handleToggle(task)}
              className={`w-full flex items-center gap-4 bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-surface-variant border-l-4 ${STATUS_ACCENT[task.status]} text-left`}
            >
              <span className="material-symbols-outlined text-primary">{STATUS_ICON[task.status]}</span>
              <span
                className={
                  task.status === "completed"
                    ? "font-body-md text-body-md text-on-surface-variant line-through flex-1"
                    : "font-body-md text-body-md text-on-surface flex-1"
                }
              >
                {task.title}
              </span>
              <Badge variant={STATUS_BADGE_VARIANT[task.status]}>{STATUS_LABEL[task.status]}</Badge>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
