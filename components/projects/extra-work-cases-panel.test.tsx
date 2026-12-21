import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ExtraWorkCasesPanel, type ExtraWorkCaseRow } from "./extra-work-cases-panel";

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock("@/app/(owner)/projekter/actions", () => ({
  createExtraWorkCaseAction: vi.fn(),
  toggleExtraWorkCaseStatusAction: vi.fn(),
  updateExtraWorkCaseAction: vi.fn(),
  updateExtraWorkCaseLocationAction: vi.fn(),
  deleteExtraWorkCaseAction: vi.fn(),
  getExtraWorkCaseHoursAction: vi.fn().mockResolvedValue({ entries: [], totalMinutes: 0 }),
  getExtraWorkLocationOptionsAction: vi.fn(),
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
    tagProjectIds: [],
    ...overrides,
  };
}

const locationOptions = {
  topId: 10,
  topName: "Etape 1",
  bloks: [
    { id: 11, name: "BLOK 1" },
    { id: 12, name: "BLOK 2" },
  ],
};

describe("ExtraWorkCasesPanel hours", () => {
  it("shows the case count but no aggregate line when nothing has been logged", () => {
    render(<ExtraWorkCasesPanel projectId={10} cases={[makeCase()]} locationOptions={locationOptions} />);
    expect(screen.getByText("Ekstraopgaver (1)")).toBeInTheDocument();
    expect(screen.queryByText(/registreret i alt/)).not.toBeInTheDocument();
  });

  it("shows the summed total hours across all cases next to the count", () => {
    render(
      <ExtraWorkCasesPanel
        projectId={10}
        cases={[makeCase({ id: 1, totalMinutes: 90 }), makeCase({ id: 2, totalMinutes: 30 })]}
        locationOptions={locationOptions}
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
        locationOptions={locationOptions}
      />
    );
    expect(screen.getByText("3,5 timer")).toBeInTheDocument();
    expect(screen.getByText("Flyt døråbning")).toBeInTheDocument();
  });
});

describe("ExtraWorkCasesPanel location picker", () => {
  it("the create dialog's picker defaults to the page's own project and lists every Blok", () => {
    render(<ExtraWorkCasesPanel projectId={10} cases={[]} locationOptions={locationOptions} />);
    fireEvent.click(screen.getByText("Opret ekstraopgave"));

    const select = screen.getByRole("combobox") as HTMLSelectElement;
    expect(select.name).toBe("projectId");
    expect(select.value).toBe("10");
    expect(screen.getByRole("option", { name: "BLOK 1" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "BLOK 2" })).toBeInTheDocument();
  });

  it("the detail dialog fetches location options scoped to the case's OWN project, not the viewing page's, defaults to its current tags, and calls the location action on submit", async () => {
    const { updateExtraWorkCaseLocationAction, getExtraWorkLocationOptionsAction } = await import(
      "@/app/(owner)/projekter/actions"
    );
    vi.mocked(updateExtraWorkCaseLocationAction).mockResolvedValue({});
    // The case's primary (11) lives in a different tree than the page (10) -
    // only the per-case fetch, scoped to 11, can return its real options.
    vi.mocked(getExtraWorkLocationOptionsAction).mockResolvedValue({
      topId: 11,
      topName: "Etape 2",
      bloks: [
        { id: 13, name: "BLOK 3" },
        { id: 14, name: "BLOK 4" },
      ],
    });

    render(
      <ExtraWorkCasesPanel
        projectId={10}
        cases={[makeCase({ id: 7, projectId: 11, tagProjectIds: [14] })]}
        locationOptions={locationOptions}
      />
    );
    fireEvent.click(screen.getByText("Opretning af tagflade"));

    expect(getExtraWorkLocationOptionsAction).toHaveBeenCalledWith(11);
    const select = (await screen.findByRole("combobox")) as HTMLSelectElement;
    expect(select.value).toBe("11");
    expect((screen.getByRole("checkbox", { name: "BLOK 4" }) as HTMLInputElement).checked).toBe(true);

    fireEvent.click(screen.getByText("Flyt"));
    expect(updateExtraWorkCaseLocationAction).toHaveBeenCalledWith(7, 11, expect.any(FormData));
  });
});
