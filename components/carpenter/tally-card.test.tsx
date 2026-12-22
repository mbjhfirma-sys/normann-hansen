import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/toast";
import { TallyCard } from "./tally-card";
import { saveMyDayEntriesAction } from "@/app/(carpenter)/hjem/actions";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("@/app/(carpenter)/hjem/actions", () => ({
  saveMyDayEntriesAction: vi.fn().mockResolvedValue(undefined),
}));

const defaultProps = {
  status: "not_started" as const,
  savedEntries: [],
  approved: false,
  ownerName: "Micheal",
  myProjects: [
    { id: 1, name: "Villavej 12" },
    { id: 2, name: "Skolegade 4" },
  ],
  openExtraWorkCases: [{ id: 9, title: "Flyt døråbning", projectName: "Villavej 12" }],
  defaultEntry: null,
};

function renderCard(overrides: Partial<React.ComponentProps<typeof TallyCard>> = {}) {
  return render(
    <ToastProvider>
      <TallyCard {...defaultProps} {...overrides} />
    </ToastProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("TallyCard", () => {
  it("starts empty with a picker prompt when nothing is saved and nothing scheduled", () => {
    renderCard();
    expect(screen.getByRole("button", { name: /Vælg projekt eller opgave/ })).toBeInTheDocument();
    expect(screen.getByText("0,0t")).toBeInTheDocument();
  });

  it("pre-fills the default scheduled entry when nothing is saved yet", () => {
    renderCard({ defaultEntry: { projectId: 1, hours: 8 } });
    expect(screen.getByText("Villavej 12")).toBeInTheDocument();
    // Total badge and the single row's stepper value coincide at 8,0t.
    expect(screen.getAllByText("8,0t")).toHaveLength(2);
  });

  it("flags a pre-filled default entry as 'Ikke gemt', since nothing has been saved yet", () => {
    renderCard({ defaultEntry: { projectId: 1, hours: 8 } });
    expect(screen.getByText("Ikke gemt")).toBeInTheDocument();
  });

  it("does not show 'Ikke gemt' when there is nothing pending (zero hours)", () => {
    renderCard();
    expect(screen.queryByText("Ikke gemt")).not.toBeInTheDocument();
  });

  it("opens the picker and adds an item at 1t, hiding it from the picker afterwards", () => {
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: /Vælg projekt eller opgave/ }));
    fireEvent.click(screen.getByText("Skolegade 4"));

    expect(screen.getAllByText("Skolegade 4")).toHaveLength(1);
    expect(screen.getAllByText("1,0t")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: /Vælg projekt eller opgave/ }));
    expect(screen.queryByText("Skolegade 4", { selector: "button *" })).not.toBeInTheDocument();
  });

  it("adjusts hours with the steppers in 0.5t increments, floored at 0", () => {
    renderCard({ defaultEntry: { projectId: 1, hours: 1 } });
    const minus = screen.getByRole("button", { name: "Færre timer" });
    const plus = screen.getByRole("button", { name: "Flere timer" });

    // Single row: the total badge and the row's own value always coincide.
    fireEvent.click(plus);
    expect(screen.getAllByText("1,5t")).toHaveLength(2);
    fireEvent.click(minus);
    fireEvent.click(minus);
    expect(screen.getAllByText("0,5t")).toHaveLength(2);
    fireEvent.click(minus);
    expect(screen.getAllByText("0,0t")).toHaveLength(2);
    expect(minus).toBeDisabled();
  });

  it("removes a row with the explicit remove control", () => {
    renderCard({ defaultEntry: { projectId: 1, hours: 4 } });
    expect(screen.getByText("Villavej 12")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fjern" }));
    expect(screen.queryByText("Villavej 12")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Vælg projekt eller opgave/ })).toBeInTheDocument();
  });

  it("groups the picker into Projekter and Ekstraopgaver sections, sub-grouping extra work by project", () => {
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: /Vælg projekt eller opgave/ }));

    const projektHeading = screen.getByText("PROJEKTER");
    const ekstraHeading = screen.getByText("EKSTRAOPGAVER");
    const villavej = screen.getByText("Villavej 12", { selector: "button *" });
    const skolegade = screen.getByText("Skolegade 4", { selector: "button *" });
    const flytDoraabning = screen.getByText("Flyt døråbning");

    // Projekter section precedes Ekstraopgaver, and within each, items follow document order.
    expect(
      projektHeading.compareDocumentPosition(ekstraHeading) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      projektHeading.compareDocumentPosition(villavej) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      ekstraHeading.compareDocumentPosition(flytDoraabning) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(villavej).toBeInTheDocument();
    expect(skolegade).toBeInTheDocument();
  });

  it("disables Gem timer at zero total, enables it once something is added", () => {
    renderCard();
    expect(screen.getByRole("button", { name: "Gem timer for i dag" })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /Vælg projekt eller opgave/ }));
    fireEvent.click(screen.getByText("Villavej 12"));
    expect(screen.getByRole("button", { name: "Gem timer for i dag" })).not.toBeDisabled();
  });

  it("saves the added items and shows the saved confirmation", async () => {
    renderCard({ defaultEntry: { projectId: 1, hours: 4 } });
    fireEvent.click(screen.getByRole("button", { name: "Gem timer for i dag" }));

    await waitFor(() => expect(saveMyDayEntriesAction).toHaveBeenCalledWith([{ projectId: 1, hours: 4 }], undefined));
    await waitFor(() => expect(screen.getByText(/Gemt: 4,0t i dag/)).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Rediger timer" })).toBeInTheDocument();
  });

  it("labels a past date instead of 'i dag', and passes that date through on save", async () => {
    renderCard({ date: "2026-09-20", defaultEntry: { projectId: 1, hours: 4 } });
    expect(screen.getByText(/20 sep/)).toBeInTheDocument();
    expect(screen.queryByText(/Timer i dag/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Gem/ }));
    await waitFor(() => expect(saveMyDayEntriesAction).toHaveBeenCalledWith([{ projectId: 1, hours: 4 }], "2026-09-20"));
  });

  it("labels the saved-confirmation summary with a past date too, not 'i dag'", () => {
    renderCard({
      date: "2026-09-20",
      status: "logged",
      savedEntries: [{ projectId: 1, extraWorkCaseId: null, name: "Villavej 12", hours: 4 }],
    });
    expect(screen.getByText(/Gemt: 4,0t 20 sep/)).toBeInTheDocument();
  });

  it("pre-fills from savedEntries (not the schedule default) when something is already saved", () => {
    renderCard({
      status: "logged",
      savedEntries: [{ projectId: 2, extraWorkCaseId: null, name: "Skolegade 4", hours: 6 }],
      defaultEntry: { projectId: 1, hours: 8 },
    });
    expect(screen.getByText(/Gemt: 6,0t i dag/)).toBeInTheDocument();
  });

  it("reopens the editable card pre-filled with the saved values when Rediger timer is clicked", () => {
    renderCard({
      status: "logged",
      savedEntries: [{ projectId: 2, extraWorkCaseId: null, name: "Skolegade 4", hours: 6 }],
    });
    fireEvent.click(screen.getByRole("button", { name: "Rediger timer" }));
    expect(screen.getByText("Skolegade 4")).toBeInTheDocument();
    expect(screen.getAllByText("6,0t")).toHaveLength(2);
  });

  it("lets the user remove their only saved entry and actually persists the removal (not stuck with Gem disabled)", async () => {
    renderCard({
      status: "logged",
      savedEntries: [{ projectId: 1, extraWorkCaseId: null, name: "Villavej 12", hours: 4 }],
    });
    fireEvent.click(screen.getByRole("button", { name: "Rediger timer" }));
    fireEvent.click(screen.getByRole("button", { name: "Fjern" }));

    expect(screen.queryByText("Villavej 12")).not.toBeInTheDocument();
    const saveButton = screen.getByRole("button", { name: "Gem timer for i dag" });
    expect(saveButton).not.toBeDisabled();

    fireEvent.click(saveButton);
    await waitFor(() => expect(saveMyDayEntriesAction).toHaveBeenCalledWith([], undefined));
  });

  it("shows an approved status message but still offers Rediger timer - approval no longer locks editing", () => {
    renderCard({
      status: "logged",
      approved: true,
      savedEntries: [{ projectId: 1, extraWorkCaseId: null, name: "Villavej 12", hours: 4 }],
    });
    expect(screen.getByText(/Villavej 12/)).toBeInTheDocument();
    expect(screen.getByText(/godkendt af chefen/i)).toBeInTheDocument();
    expect(screen.getByText(/Micheal/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rediger timer" })).toBeInTheDocument();
  });

  it("still allows editing an approved day's entries end to end (steppers, save)", () => {
    renderCard({
      status: "logged",
      approved: true,
      savedEntries: [{ projectId: 1, extraWorkCaseId: null, name: "Villavej 12", hours: 4 }],
    });
    fireEvent.click(screen.getByRole("button", { name: "Rediger timer" }));

    const plus = screen.getByRole("button", { name: "Flere timer" });
    fireEvent.click(plus);
    expect(screen.getAllByText("4,5t")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Gem timer for i dag" })).not.toBeDisabled();
  });
});
