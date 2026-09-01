import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ProjectsListClient } from "./projects-list-client";

vi.mock("@/app/(owner)/projekter/actions", () => ({
  createProjectAction: vi.fn(),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({
    showToast: vi.fn(),
  }),
}));

const projects = [
  { id: 1, name: "Nyt tag", address: "Strandvej 42", status: "active", startDate: "2026-08-24", endDate: "2026-09-04" },
  { id: 2, name: "Ny terrasse", address: "Køgevej 18", status: "active", startDate: "2026-08-20", endDate: "2026-08-29" },
  { id: 3, name: "Service", address: "Industrivej 7", status: "planned", startDate: "2026-09-01", endDate: null },
];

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
});
