import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import { ProjectsListClient, type ProjectOverviewRow } from "./projects-list-client";

vi.mock("@/app/(owner)/projekter/actions", () => ({
  createProjectAction: vi.fn(),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({
    showToast: vi.fn(),
  }),
}));

const projects: ProjectOverviewRow[] = [
  {
    id: 1,
    name: "Nyt tag",
    address: "Strandvej 42",
    status: "active",
    startDate: "2026-08-24",
    endDate: "2026-09-04",
    team: [{ id: 1, name: "Mads Jensen" }],
    taskCount: 8,
    completedTaskCount: 5,
    weekMinutes: 480,
    lastActivityAt: null,
    overdue: false,
    phases: [],
  },
  {
    id: 2,
    name: "Ny terrasse",
    address: "Køgevej 18",
    status: "active",
    startDate: "2026-08-20",
    endDate: "2026-08-29",
    team: [{ id: 2, name: "Peter Hansen" }],
    taskCount: 6,
    completedTaskCount: 3,
    weekMinutes: 0,
    lastActivityAt: null,
    overdue: true,
    phases: [],
  },
  {
    id: 3,
    name: "Service",
    address: "Industrivej 7",
    status: "planned",
    startDate: "2026-09-01",
    endDate: null,
    team: [],
    taskCount: 0,
    completedTaskCount: 0,
    weekMinutes: 0,
    lastActivityAt: null,
    overdue: false,
    phases: [],
  },
];

const bigProject: ProjectOverviewRow = {
  id: 4,
  name: "Nyt kvarter",
  address: "Flere adresser",
  status: "active",
  startDate: "2026-08-01",
  endDate: null,
  team: [{ id: 3, name: "Thomas Berg" }],
  taskCount: 4,
  completedTaskCount: 1,
  weekMinutes: 120,
  lastActivityAt: null,
  overdue: false,
  phases: [
    {
      id: 5,
      name: "Tag A",
      address: "Bakkevej 3",
      status: "active",
      startDate: "2026-08-01",
      endDate: null,
      team: [{ id: 3, name: "Thomas Berg" }],
      taskCount: 2,
      completedTaskCount: 1,
      weekMinutes: 120,
      lastActivityAt: null,
      overdue: false,
    },
    {
      id: 6,
      name: "Tag B",
      address: "Bakkevej 5",
      status: "planned",
      startDate: null,
      endDate: null,
      team: [],
      taskCount: 2,
      completedTaskCount: 0,
      weekMinutes: 0,
      lastActivityAt: null,
      overdue: false,
    },
  ],
};

describe("ProjectsListClient", () => {
  beforeEach(() => {
    cleanup();
  });

  it("filters by status", () => {
    render(<ProjectsListClient projects={projects} />);
    fireEvent.click(screen.getByText("Kommende"));
    expect(screen.getByText("Service")).toBeInTheDocument();
    expect(screen.queryByText("Nyt tag")).not.toBeInTheDocument();
  });

  it("filters by search text across name and address", () => {
    render(<ProjectsListClient projects={projects} />);
    const searchInput = screen.getByPlaceholderText("Søg projekter...");
    fireEvent.change(searchInput, { target: { value: "Køgevej" } });
    expect(screen.getByText("Ny terrasse")).toBeInTheDocument();
    expect(screen.queryByText("Nyt tag")).not.toBeInTheDocument();
  });

  it("shows an overdue filter chip only when a project is overdue, and filters to it", () => {
    render(<ProjectsListClient projects={projects} />);
    fireEvent.click(screen.getByText(/Forsinkede/));
    expect(screen.getByText("Ny terrasse")).toBeInTheDocument();
    expect(screen.queryByText("Nyt tag")).not.toBeInTheDocument();
    expect(screen.queryByText("Service")).not.toBeInTheDocument();
  });

  it("does not show the overdue filter chip when nothing is overdue", () => {
    render(<ProjectsListClient projects={projects.map((p) => ({ ...p, overdue: false }))} />);
    expect(screen.queryByText(/Forsinkede/)).not.toBeInTheDocument();
  });

  it("marks an overdue project's status cell rather than its stored status", () => {
    render(<ProjectsListClient projects={projects} />);
    const row = screen.getByText("Ny terrasse").closest("tr")!;
    expect(within(row).getByText("⚠ Forsinket")).toBeInTheDocument();
  });

  it("reverses sort order when the Projekt header is clicked", () => {
    render(<ProjectsListClient projects={projects} />);
    const namesInOrder = () => screen.getAllByRole("row").slice(1).map((r) => within(r).queryByText(/Nyt tag|Ny terrasse|Service/)?.textContent);
    expect(namesInOrder()).toEqual(["Ny terrasse", "Nyt tag", "Service"]);
    fireEvent.click(screen.getByText("PROJEKT"));
    expect(namesInOrder()).toEqual(["Service", "Nyt tag", "Ny terrasse"]);
  });

  it("keeps a multi-phase project's phases hidden until expanded", () => {
    render(<ProjectsListClient projects={[bigProject]} />);
    expect(screen.getByText("Nyt kvarter")).toBeInTheDocument();
    expect(screen.getByText("2 blokke")).toBeInTheDocument();
    expect(screen.queryByText("Tag A")).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Vis blokke"));
    expect(screen.getByText("Tag A")).toBeInTheDocument();
    expect(screen.getByText("Tag B")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Skjul blokke"));
    expect(screen.queryByText("Tag A")).not.toBeInTheDocument();
  });

  it("matches a project on the list when the search text hits one of its phases", () => {
    render(<ProjectsListClient projects={[...projects, bigProject]} />);
    fireEvent.change(screen.getByPlaceholderText("Søg projekter..."), { target: { value: "Bakkevej 5" } });
    expect(screen.getByText("Nyt kvarter")).toBeInTheDocument();
    expect(screen.queryByText("Nyt tag")).not.toBeInTheDocument();
  });
});
