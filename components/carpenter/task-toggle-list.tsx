"use client";

import { useState, useTransition } from "react";
import { useToast } from "@/components/ui/toast";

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

  if (tasks.length === 0) {
    return <p className="font-body-md text-body-md text-on-surface-variant">Ingen opgaver endnu.</p>;
  }

  return (
    <div className="space-y-2">
      {tasks.map((task) => (
        <button
          key={task.id}
          onClick={() => handleToggle(task)}
          className="w-full flex items-center gap-4 bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-surface-variant text-left"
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
        </button>
      ))}
    </div>
  );
}
