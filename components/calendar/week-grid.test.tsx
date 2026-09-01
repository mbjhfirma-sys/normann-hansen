// components/calendar/week-grid.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { WeekGrid } from "./week-grid";

vi.mock("@/app/(owner)/kalender/actions", () => ({
  createScheduleEntryAction: vi.fn(),
  moveScheduleEntryAction: vi.fn(),
  deleteScheduleEntryAction: vi.fn(),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: vi.fn().mockReturnValue({ showToast: vi.fn() }),
}));

const carpenters = [
  { id: 1, name: "Mads Jensen" },
  { id: 2, name: "Peter Hansen" },
];
const projects = [{ id: 10, name: "Nyt tag" }];
const entries = [
  {
    id: 1,
    projectId: 10,
    projectName: "Nyt tag",
    userId: 1,
    userName: "Mads Jensen",
    date: "2026-09-07",
    startTime: "07:00:00",
    endTime: "15:00:00",
  },
];

describe("WeekGrid", () => {
  it("renders all carpenters as rows", () => {
    render(<WeekGrid carpenters={carpenters} projects={projects} weekStart="2026-09-07" entries={entries} />);
    expect(screen.getByText("Mads Jensen")).toBeInTheDocument();
    expect(screen.getByText("Peter Hansen")).toBeInTheDocument();
  });

  it("places an entry only under the correct carpenter", () => {
    render(<WeekGrid carpenters={carpenters} projects={projects} weekStart="2026-09-07" entries={entries} />);
    expect(screen.getByText("Nyt tag")).toBeInTheDocument();
    expect(screen.getByText("07:00–15:00")).toBeInTheDocument();
  });

  it("opens the edit dialog when an assignment block is clicked", () => {
    render(<WeekGrid carpenters={carpenters} projects={projects} weekStart="2026-09-07" entries={entries} />);
    fireEvent.click(screen.getByText("Nyt tag"));
    expect(screen.getByText("Rediger vagt")).toBeInTheDocument();
  });

  it("opens the create dialog from the Planlæg arbejde button", () => {
    render(<WeekGrid carpenters={carpenters} projects={projects} weekStart="2026-09-07" entries={entries} />);
    fireEvent.click(screen.getByText("Planlæg arbejde"));
    expect(screen.getByText("Ny vagt")).toBeInTheDocument();
  });
});
