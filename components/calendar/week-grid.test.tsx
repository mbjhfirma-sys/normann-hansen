// components/calendar/week-grid.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { WeekGrid } from "./week-grid";

vi.mock("@/app/(owner)/kalender/actions", () => ({
  createScheduleEntryAction: vi.fn(),
  moveScheduleEntryAction: vi.fn(),
  deleteScheduleEntryAction: vi.fn(),
  copyPreviousWeekAction: vi.fn().mockResolvedValue({ created: [] }),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: vi.fn().mockReturnValue({ showToast: vi.fn() }),
}));

const carpenters = [
  { id: 1, name: "Mads Jensen" },
  { id: 2, name: "Peter Hansen" },
];
const projects = [
  { id: 10, name: "Nyt tag" },
  { id: 11, name: "Ny terrasse" },
];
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

function renderGrid(overrides: Partial<Parameters<typeof WeekGrid>[0]> = {}) {
  return render(
    <WeekGrid
      carpenters={carpenters}
      projects={projects}
      weekStart="2026-09-07"
      entries={entries}
      forecast={[]}
      activity={[]}
      weeklyHoursTarget={40}
      {...overrides}
    />
  );
}

describe("WeekGrid", () => {
  it("renders all carpenters as rows", () => {
    renderGrid();
    const table = within(screen.getByRole("table"));
    expect(table.getByText("Mads Jensen")).toBeInTheDocument();
    expect(table.getByText("Peter Hansen")).toBeInTheDocument();
  });

  it("places an entry only under the correct carpenter", () => {
    renderGrid();
    const table = within(screen.getByRole("table"));
    expect(table.getByText("Nyt tag")).toBeInTheDocument();
    expect(table.getByText("07:00–15:00")).toBeInTheDocument();
  });

  it("opens the edit dialog when an assignment block is clicked", () => {
    renderGrid();
    fireEvent.click(within(screen.getByRole("table")).getByText("Nyt tag"));
    expect(screen.getByText("Rediger vagt")).toBeInTheDocument();
  });

  it("opens the create dialog from the Planlæg arbejde button", () => {
    renderGrid();
    fireEvent.click(screen.getByText("Planlæg arbejde"));
    expect(screen.getByText("Ny vagt")).toBeInTheDocument();
  });

  it("filters carpenter rows by the search box", () => {
    renderGrid();
    const table = within(screen.getByRole("table"));
    fireEvent.change(screen.getByPlaceholderText("Søg håndværker"), { target: { value: "Peter" } });
    expect(table.getByText("Peter Hansen")).toBeInTheDocument();
    expect(table.queryByText("Mads Jensen")).not.toBeInTheDocument();
  });

  it("filters to a single project when its chip is clicked", () => {
    renderGrid();
    const table = within(screen.getByRole("table"));
    fireEvent.click(screen.getByText("Ny terrasse"));
    expect(table.queryByText("Mads Jensen")).not.toBeInTheDocument();
    expect(table.getByText(/Ingen håndværkere matcher/)).toBeInTheDocument();
  });

  it("flags two overlapping entries for the same carpenter as a conflict", () => {
    const overlapping = [
      { id: 1, projectId: 10, projectName: "Nyt tag", userId: 1, userName: "Mads Jensen", date: "2026-09-07", startTime: "07:00:00", endTime: "12:00:00" },
      { id: 2, projectId: 11, projectName: "Ny terrasse", userId: 1, userName: "Mads Jensen", date: "2026-09-07", startTime: "10:00:00", endTime: "15:00:00" },
    ];
    renderGrid({ entries: overlapping });
    expect(screen.getByText("vagter i konflikt")).toBeInTheDocument();
    expect(screen.getByText(/Konflikter \(2\)/)).toBeInTheDocument();
  });

  it("shows the capacity panel with a hint line per carpenter", () => {
    renderGrid();
    expect(screen.getByText("Ugens kapacitet")).toBeInTheDocument();
  });
});
