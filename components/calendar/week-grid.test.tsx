// components/calendar/week-grid.test.tsx
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { WeekGrid } from "./week-grid";

const createScheduleEntryAction = vi.fn();
const moveScheduleEntryAction = vi.fn();
const deleteScheduleEntryAction = vi.fn();
const copyPreviousWeekAction = vi.fn().mockResolvedValue({ created: [] });
vi.mock("@/app/(owner)/kalender/actions", () => ({
  createScheduleEntryAction: (...args: unknown[]) => createScheduleEntryAction(...args),
  moveScheduleEntryAction: (...args: unknown[]) => moveScheduleEntryAction(...args),
  deleteScheduleEntryAction: (...args: unknown[]) => deleteScheduleEntryAction(...args),
  copyPreviousWeekAction: (...args: unknown[]) => copyPreviousWeekAction(...args),
}));

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: vi.fn().mockReturnValue({ showToast: vi.fn() }),
}));

afterEach(() => {
  vi.clearAllMocks();
  copyPreviousWeekAction.mockResolvedValue({ created: [] });
});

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

  it("refreshes the page after deleting an entry, so the activity log picks up the change", async () => {
    deleteScheduleEntryAction.mockResolvedValue(undefined);
    renderGrid();
    fireEvent.click(within(screen.getByRole("table")).getByText("Nyt tag"));
    fireEvent.click(screen.getByText("Fjern"));
    await waitFor(() => expect(deleteScheduleEntryAction).toHaveBeenCalledWith(1));
    expect(refresh).toHaveBeenCalled();
  });

  it("refreshes the page after creating an entry, so the activity log picks up the change", async () => {
    createScheduleEntryAction.mockResolvedValue({
      id: 2,
      projectId: 10,
      projectName: "Nyt tag",
      userId: 2,
      userName: "Peter Hansen",
      date: "2026-09-07",
      startTime: "07:00",
      endTime: "15:00",
    });
    renderGrid();
    fireEvent.click(screen.getByText("Planlæg arbejde"));
    fireEvent.click(screen.getByText("Gem"));
    await waitFor(() => expect(createScheduleEntryAction).toHaveBeenCalled());
    expect(refresh).toHaveBeenCalled();
  });

  it("shows registered time for a day only after the toggle is switched on", () => {
    const actualEntries = [
      { id: 100, userId: 1, projectId: 10, projectName: "Nyt tag", date: "2026-09-07", startTime: "07:00", endTime: "15:00", minutes: 480, workType: "production" as const },
    ];
    renderGrid({ actualEntries });
    expect(screen.queryByText("Registreret")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Vis registreret tid"));
    expect(screen.getByText("Registreret")).toBeInTheDocument();
    expect(screen.getByText(/Nyt tag · 8,0t/)).toBeInTheDocument();
  });

  it("flags a mismatch when the registered project differs from what was planned", () => {
    const actualEntries = [
      { id: 101, userId: 1, projectId: 11, projectName: "Ny terrasse", date: "2026-09-07", startTime: "07:00", endTime: "15:00", minutes: 480, workType: "production" as const },
    ];
    renderGrid({ actualEntries });
    fireEvent.click(screen.getByText("Vis registreret tid"));
    expect(screen.getByText(/Ny terrasse · 8,0t/)).toBeInTheDocument();
    expect(screen.getByText("Registreret").closest("div")).toHaveClass("border-error/50");
  });

  it("tags a registered entry as 'Ekstra' when it's extra work, so it isn't mistaken for ordinary project work on that project", () => {
    const actualEntries = [
      { id: 102, userId: 1, projectId: 10, projectName: "Nyt tag", date: "2026-09-07", startTime: "07:00", endTime: "15:00", minutes: 480, workType: "extra" as const },
    ];
    renderGrid({ actualEntries });
    fireEvent.click(screen.getByText("Vis registreret tid"));
    expect(screen.getByText(/Nyt tag · 8,0t/)).toBeInTheDocument();
    expect(screen.getByText("Ekstra")).toBeInTheDocument();
  });

  it("does not show the 'Ekstra' tag for ordinary production work", () => {
    const actualEntries = [
      { id: 103, userId: 1, projectId: 10, projectName: "Nyt tag", date: "2026-09-07", startTime: "07:00", endTime: "15:00", minutes: 480, workType: "production" as const },
    ];
    renderGrid({ actualEntries });
    fireEvent.click(screen.getByText("Vis registreret tid"));
    expect(screen.queryByText("Ekstra")).not.toBeInTheDocument();
  });

  it("renders the missing-registrations banner when there are entries", () => {
    renderGrid({ missingRegistrations: [{ userId: 1, userName: "Mads Jensen" }] });
    expect(screen.getByText("Manglende registrering i går")).toBeInTheDocument();
  });

  it("hides the missing-registrations banner when there are none", () => {
    renderGrid({ missingRegistrations: [] });
    expect(screen.queryByText("Manglende registrering i går")).not.toBeInTheDocument();
  });

  it("refreshes the page after copying the previous week", async () => {
    copyPreviousWeekAction.mockResolvedValue({
      created: [
        {
          id: 3,
          projectId: 10,
          projectName: "Nyt tag",
          userId: 2,
          userName: "Peter Hansen",
          date: "2026-09-08",
          startTime: "07:00",
          endTime: "15:00",
        },
      ],
    });
    renderGrid();
    fireEvent.click(screen.getByText("Kopiér forrige uge"));
    await waitFor(() => expect(copyPreviousWeekAction).toHaveBeenCalled());
    expect(refresh).toHaveBeenCalled();
  });
});
