"use client";

import { useState, useTransition } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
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

  return (
    <div className="space-y-2">
      {tasks.map((task, index) => (
        <div
          key={task.id}
          className="flex items-center gap-4 bg-surface-container-lowest rounded-xl p-4 shadow-sm border border-surface-variant"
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
  );
}
