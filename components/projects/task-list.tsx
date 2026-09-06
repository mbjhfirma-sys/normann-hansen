"use client";

import { useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { StatCard } from "@/components/projects/stat-card";
import { addTaskAction, cycleTaskStatusAction, moveTaskAction } from "@/app/(owner)/projekter/[id]/opgaver/actions";

type TaskStatus = "not_started" | "in_progress" | "completed";

interface Task {
  id: number;
  title: string;
  status: TaskStatus;
  position: number;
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

export function TaskList({ projectId, initialTasks }: { projectId: number; initialTasks: Task[] }) {
  const [tasks, setTasks] = useState(initialTasks);
  const [newTitle, setNewTitle] = useState("");
  const [, startTransition] = useTransition();
  const { showToast } = useToast();

  function handleToggle(task: Task) {
    const previous = tasks;
    const nextStatus = NEXT_STATUS[task.status];
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)));
    startTransition(async () => {
      try {
        await cycleTaskStatusAction(projectId, task.id, nextStatus);
      } catch {
        setTasks(previous);
        showToast("Kunne ikke opdatere opgaven", "error");
      }
    });
  }

  function handleMove(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= tasks.length) return;
    const previous = tasks;
    const reordered = [...tasks];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    setTasks(reordered);
    startTransition(async () => {
      try {
        await moveTaskAction(projectId, reordered.map((t) => t.id));
      } catch {
        setTasks(previous);
        showToast("Kunne ikke gemme rækkefølgen", "error");
      }
    });
  }

  function handleAdd() {
    if (!newTitle.trim()) return;
    const title = newTitle.trim();
    setNewTitle("");
    startTransition(async () => {
      const task = await addTaskAction(projectId, title);
      setTasks((prev) => [...prev, task]);
    });
  }

  const completedCount = tasks.filter((t) => t.status === "completed").length;
  const inProgressCount = tasks.filter((t) => t.status === "in_progress").length;
  const notStartedCount = tasks.filter((t) => t.status === "not_started").length;

  return (
    <div className="space-y-gutter">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard icon="checklist" label="Opgaver i alt" value={tasks.length} />
        <StatCard icon="check_circle" label="Fuldført" value={completedCount} />
        <StatCard icon="pending" label="I gang" value={inProgressCount} />
        <StatCard icon="radio_button_unchecked" label="Ikke startet" value={notStartedCount} />
      </div>

      <div className="space-y-2">
        {tasks.map((task, index) => (
          <div
            key={task.id}
            className={`flex items-center gap-4 bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-surface-variant border-l-4 ${STATUS_ACCENT[task.status]}`}
          >
            <button onClick={() => handleToggle(task)} className="text-primary" aria-label={`Skift status for ${task.title}`}>
              <span className="material-symbols-outlined">{STATUS_ICON[task.status]}</span>
            </button>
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
            <div className="flex gap-1">
              <button
                onClick={() => handleMove(index, -1)}
                disabled={index === 0}
                aria-label={`Flyt ${task.title} op`}
                className="text-on-surface-variant disabled:opacity-30"
              >
                <span className="material-symbols-outlined text-[18px]">arrow_upward</span>
              </button>
              <button
                onClick={() => handleMove(index, 1)}
                disabled={index === tasks.length - 1}
                aria-label={`Flyt ${task.title} ned`}
                className="text-on-surface-variant disabled:opacity-30"
              >
                <span className="material-symbols-outlined text-[18px]">arrow_downward</span>
              </button>
            </div>
          </div>
        ))}
        <div className="flex gap-2 pt-2">
          <Input
            placeholder="Ny opgave..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
          />
          <Button type="button" onClick={handleAdd}>
            Tilføj
          </Button>
        </div>
      </div>
    </div>
  );
}
