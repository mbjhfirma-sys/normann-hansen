import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/toast";
import { TaskToggleList } from "./task-toggle-list";

afterEach(() => {
  cleanup();
});

const tasks = [
  { id: 1, title: "Demonter eksisterende tag", status: "completed" as const },
  { id: 2, title: "Monter undertag", status: "in_progress" as const },
  { id: 3, title: "Monter tagsten", status: "not_started" as const },
];

function renderList(onToggle = vi.fn().mockResolvedValue(undefined)) {
  return { onToggle, ...render(
    <ToastProvider>
      <TaskToggleList projectId={1} initialTasks={tasks} onToggle={onToggle} />
    </ToastProvider>
  ) };
}

describe("TaskToggleList", () => {
  it("shows the empty state and no stat row when there are no tasks", () => {
    render(
      <ToastProvider>
        <TaskToggleList projectId={1} initialTasks={[]} onToggle={vi.fn()} />
      </ToastProvider>
    );
    expect(screen.getByText("Ingen opgaver endnu.")).toBeInTheDocument();
    expect(screen.queryByText("Opgaver i alt")).not.toBeInTheDocument();
  });

  it("summarizes task counts by status in the stat row", () => {
    renderList();
    expect(screen.getByText("Opgaver i alt")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument(); // total: 1 completed + 1 in_progress + 1 not_started
  });

  it("cycles a task's status when clicked", async () => {
    const { onToggle } = renderList();
    fireEvent.click(screen.getByText("Monter tagsten"));
    expect(onToggle).toHaveBeenCalledWith(1, 3, "in_progress");
  });

  it("shows a status badge per task", () => {
    renderList();
    expect(screen.getByText("Fuldført", { selector: "span.inline-flex" })).toBeInTheDocument();
    expect(screen.getByText("Ikke startet", { selector: "span.inline-flex" })).toBeInTheDocument();
  });
});
