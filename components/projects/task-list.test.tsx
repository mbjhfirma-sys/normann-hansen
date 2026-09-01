import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/toast";
import { TaskList } from "./task-list";

afterEach(() => {
  cleanup();
});

vi.mock("@/app/(owner)/projekter/[id]/opgaver/actions", () => ({
  addTaskAction: vi.fn().mockResolvedValue({ id: 99, title: "Ny opgave", status: "not_started", position: 2 }),
  cycleTaskStatusAction: vi.fn().mockResolvedValue(undefined),
  moveTaskAction: vi.fn().mockResolvedValue(undefined),
}));

const tasks = [
  { id: 1, title: "Demonter tag", status: "not_started" as const, position: 0 },
  { id: 2, title: "Monter undertag", status: "not_started" as const, position: 1 },
];

describe("TaskList", () => {
  it("cycles a task's status icon forward when clicked", () => {
    render(
      <ToastProvider>
        <TaskList projectId={1} initialTasks={tasks} />
      </ToastProvider>
    );
    const toggle = screen.getByLabelText("Skift status for Demonter tag");
    expect(toggle.querySelector(".material-symbols-outlined")?.textContent).toBe("radio_button_unchecked");
    fireEvent.click(toggle);
    expect(toggle.querySelector(".material-symbols-outlined")?.textContent).toBe("pending");
  });

  it("disables moving the first task up and the last task down", () => {
    render(
      <ToastProvider>
        <TaskList projectId={1} initialTasks={tasks} />
      </ToastProvider>
    );
    expect(screen.getByLabelText("Flyt Demonter tag op")).toBeDisabled();
    expect(screen.getByLabelText("Flyt Monter undertag ned")).toBeDisabled();
    expect(screen.getByLabelText("Flyt Demonter tag ned")).not.toBeDisabled();
  });
});
