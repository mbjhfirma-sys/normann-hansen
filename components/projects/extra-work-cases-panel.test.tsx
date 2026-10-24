import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ExtraWorkCasesPanel, type ExtraWorkCaseRow } from "./extra-work-cases-panel";

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock("@/app/(owner)/projekter/actions", () => ({
  createExtraWorkCaseAction: vi.fn(),
  toggleExtraWorkCaseStatusAction: vi.fn(),
  updateExtraWorkCaseAction: vi.fn(),
  deleteExtraWorkCaseAction: vi.fn(),
  getExtraWorkCaseHoursAction: vi.fn().mockResolvedValue({ entries: [], totalMinutes: 0 }),
}));

function makeCase(overrides: Partial<ExtraWorkCaseRow> = {}): ExtraWorkCaseRow {
  return {
    id: 1,
    projectId: 10,
    projectName: "Etape 1",
    title: "Opretning af tagflade",
    description: null,
    status: "open",
    totalMinutes: 0,
    ...overrides,
  };
}

describe("ExtraWorkCasesPanel hours", () => {
  it("shows the case count but no aggregate line when nothing has been logged", () => {
    render(<ExtraWorkCasesPanel projectId={10} cases={[makeCase()]} />);
    expect(screen.getByText("Ekstraopgaver (1)")).toBeInTheDocument();
    expect(screen.queryByText(/registreret i alt/)).not.toBeInTheDocument();
  });

  it("shows the summed total hours across all cases next to the count", () => {
    render(
      <ExtraWorkCasesPanel
        projectId={10}
        cases={[makeCase({ id: 1, totalMinutes: 90 }), makeCase({ id: 2, totalMinutes: 30 })]}
      />
    );
    // 90 + 30 minutes = 2,0 timer.
    expect(screen.getByText("2,0 timer registreret i alt")).toBeInTheDocument();
  });

  it("shows each case's own logged hours next to its row, and omits it for a case with none", () => {
    render(
      <ExtraWorkCasesPanel
        projectId={10}
        cases={[
          makeCase({ id: 1, title: "Opretning af tagflade", totalMinutes: 210 }),
          makeCase({ id: 2, title: "Flyt døråbning", totalMinutes: 0 }),
        ]}
      />
    );
    expect(screen.getByText("3,5 timer")).toBeInTheDocument();
    expect(screen.getByText("Flyt døråbning")).toBeInTheDocument();
  });
});
