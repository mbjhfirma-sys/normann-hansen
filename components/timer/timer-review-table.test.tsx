import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/toast";
import { TimerReviewTable } from "./timer-review-table";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

const approveTimeEntriesAction = vi.fn().mockResolvedValue(undefined);
const createTimeEntryAction = vi.fn().mockResolvedValue(undefined);
const updateTimeEntryAction = vi.fn().mockResolvedValue(undefined);
const deleteTimeEntryAction = vi.fn().mockResolvedValue(undefined);
vi.mock("@/app/(owner)/timer/actions", () => ({
  approveTimeEntriesAction: (...args: unknown[]) => approveTimeEntriesAction(...args),
  createTimeEntryAction: (...args: unknown[]) => createTimeEntryAction(...args),
  updateTimeEntryAction: (...args: unknown[]) => updateTimeEntryAction(...args),
  deleteTimeEntryAction: (...args: unknown[]) => deleteTimeEntryAction(...args),
}));

const defaultProps = {
  title: "Tidsregistrering",
  weekLabel: "Uge 36 (31. Aug – 6. Sep)",
  todayHref: "/timer?week=2026-08-31",
  prevHref: "/timer?week=2026-08-24",
  nextHref: "/timer?week=2026-09-07",
  weekStart: "2026-08-31",
  carpenters: [{ id: 1, name: "Anders Jensen" }],
  projects: [{ id: 1, name: "Villa Skovvej" }],
  entries: [
    {
      id: 1,
      userId: 1,
      userName: "Anders Jensen",
      userAvatarUrl: null,
      projectId: 1,
      projectName: "Villa Skovvej",
      date: "2026-08-31",
      dayLabel: "Man, 31. Aug",
      startTime: "07:00",
      endTime: "15:00",
      hours: 8,
      activity: "Tømrerarbejde",
      approvalStatus: "pending" as const,
      workType: "normal" as const,
      extraWorkCaseId: null,
      extraWorkCaseTitle: null,
    },
  ],
  activity: [],
};

function renderTable(overrides: Partial<React.ComponentProps<typeof TimerReviewTable>> = {}) {
  return render(
    <ToastProvider>
      <TimerReviewTable {...defaultProps} {...overrides} />
    </ToastProvider>
  );
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("TimerReviewTable", () => {
  it("renders the title, week-label and week-nav links in the same header row as the table's CSV/Approve actions", () => {
    renderTable();
    expect(screen.getByText("Tidsregistrering")).toBeInTheDocument();
    expect(screen.getByText("Uge 36 (31. Aug – 6. Sep)")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "I dag" })).toHaveAttribute("href", defaultProps.todayHref);
    expect(screen.getByRole("link", { name: "Forrige uge" })).toHaveAttribute("href", defaultProps.prevHref);
    expect(screen.getByRole("link", { name: "Næste uge" })).toHaveAttribute("href", defaultProps.nextHref);
    expect(screen.getByRole("button", { name: /Eksportér CSV/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Godkend Valgte$/ })).toBeInTheDocument();
  });

  it("flows row selection into the header's Godkend Valgte button and approves the selected entry on click", async () => {
    renderTable();

    // Nothing selected yet - approve button (owned by the header) is disabled.
    expect(screen.getByRole("button", { name: /Godkend Valgte$/ })).toBeDisabled();

    const row = screen.getByText("Anders Jensen").closest("tr")!;
    fireEvent.click(within(row).getByRole("checkbox"));

    const approveButton = screen.getByRole("button", { name: /Godkend Valgte \(1\)$/ });
    expect(approveButton).not.toBeDisabled();

    fireEvent.click(approveButton);

    await waitFor(() => expect(approveTimeEntriesAction).toHaveBeenCalledWith([1]));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(await screen.findByText("Registreringer godkendt")).toBeInTheDocument();
  });

  it("opens the create-entry dialog from + Ny registrering", () => {
    renderTable();
    fireEvent.click(screen.getByRole("button", { name: "+ Ny registrering" }));
    expect(screen.getByText("Ny registrering")).toBeInTheDocument();
  });

  it("rejects an end time at or before the start time client-side, without calling the server action", async () => {
    renderTable();
    fireEvent.click(screen.getByRole("button", { name: "+ Ny registrering" }));

    fireEvent.change(screen.getByDisplayValue("15:00"), { target: { value: "07:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Gem" }));

    expect(await screen.findByText("Sluttidspunkt skal være efter starttidspunkt")).toBeInTheDocument();
    expect(createTimeEntryAction).not.toHaveBeenCalled();
  });

  const extraWorkCases = [{ id: 7, projectId: 2, projectName: "Villa Skovvej - Ekstra", title: "Flyt døråbning" }];

  it("creates an entry classified as extra work, swapping the Projekt dropdown for an Ekstraopgave dropdown", async () => {
    renderTable({ extraWorkCases });
    fireEvent.click(screen.getByRole("button", { name: "+ Ny registrering" }));

    // "Projekt" also appears as a table column header, so only the dialog's
    // own label (a second occurrence) should disappear when switching type.
    expect(screen.getAllByText("Projekt")).toHaveLength(2);
    fireEvent.change(screen.getByDisplayValue("Normalt arbejde"), { target: { value: "extra" } });
    expect(screen.getAllByText("Projekt")).toHaveLength(1);
    fireEvent.change(screen.getByText("Vælg ekstraopgave...").closest("select")!, { target: { value: "7" } });
    fireEvent.click(screen.getByRole("button", { name: "Gem" }));

    await waitFor(() => expect(createTimeEntryAction).toHaveBeenCalledWith(expect.objectContaining({ extraWorkCaseId: 7 })));
  });

  it("blocks saving an extra-work entry with no case chosen, without calling the server action", async () => {
    renderTable({ extraWorkCases });
    fireEvent.click(screen.getByRole("button", { name: "+ Ny registrering" }));

    fireEvent.change(screen.getByDisplayValue("Normalt arbejde"), { target: { value: "extra" } });
    fireEvent.click(screen.getByRole("button", { name: "Gem" }));

    expect(await screen.findByText("Vælg en ekstraopgave")).toBeInTheDocument();
    expect(createTimeEntryAction).not.toHaveBeenCalled();
  });

  it("pre-selects Ekstraopgave type and the entry's own case when editing an existing extra-work entry", async () => {
    const entries = [
      {
        ...defaultProps.entries[0],
        id: 3,
        workType: "extra" as const,
        extraWorkCaseId: 7,
        extraWorkCaseTitle: "Flyt døråbning",
      },
    ];
    renderTable({ entries, extraWorkCases });
    fireEvent.click(within(screen.getByText("Anders Jensen").closest("tr")!).getByText("more_vert"));
    fireEvent.click(screen.getByText("Rediger"));

    expect(screen.getByDisplayValue("Ekstraopgave")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Gem" }));
    await waitFor(() => expect(updateTimeEntryAction).toHaveBeenCalledWith(3, expect.objectContaining({ extraWorkCaseId: 7 })));
  });

  it("shows the entry's time range in the Tid column", () => {
    renderTable();
    expect(screen.getByText("07:00–15:00")).toBeInTheDocument();
  });

  it("flags an entry over 8 hours and offers an overtime filter that isolates it", () => {
    const entries = [
      ...defaultProps.entries,
      {
        id: 2,
        userId: 2,
        userName: "Overtime Person",
        userAvatarUrl: null,
        projectId: 1,
        projectName: "Villa Skovvej",
        date: "2026-08-31",
        dayLabel: "Man, 31. Aug",
        startTime: "07:00",
        endTime: "18:00",
        hours: 11,
        activity: null,
        approvalStatus: "pending" as const,
        workType: "normal" as const,
        extraWorkCaseId: null,
        extraWorkCaseTitle: null,
      },
    ];
    renderTable({ entries });
    expect(screen.getByText("11.0 ⚠")).toBeInTheDocument();

    fireEvent.click(screen.getByText(/Over 8t/));
    expect(screen.getByText("Overtime Person")).toBeInTheDocument();
    expect(screen.queryByText("Anders Jensen")).not.toBeInTheDocument();
  });

  it("shows an Ekstra badge and offers a type filter that isolates extra-work entries", () => {
    const entries = [
      ...defaultProps.entries,
      {
        id: 3,
        userId: 1,
        userName: "Anders Jensen",
        userAvatarUrl: null,
        projectId: 1,
        projectName: "Villa Skovvej",
        date: "2026-08-31",
        dayLabel: "Man, 31. Aug",
        startTime: "07:00",
        endTime: "09:00",
        hours: 2,
        activity: null,
        approvalStatus: "pending" as const,
        workType: "extra" as const,
        extraWorkCaseId: 1,
        extraWorkCaseTitle: "Flyt døråbning",
      },
    ];
    renderTable({ entries });
    expect(screen.getAllByText("Ekstra")).toHaveLength(1);
    // The case title is shown directly under the project name, not just on hover -
    // otherwise the owner has no way to tell which extra-work case an "Ekstra" entry is.
    expect(screen.getByText("Flyt døråbning")).toBeInTheDocument();

    fireEvent.click(screen.getByText(/Ekstraopgaver \(1\)/));
    const rows = screen.getAllByRole("row").slice(1); // drop the header row
    expect(rows).toHaveLength(1);
    expect(screen.getByText("Ekstra")).toBeInTheDocument();
  });

  it("indents Etape/Blok entries in the project filter dropdown", () => {
    renderTable({
      projects: [
        { id: 1, name: "Villa Skovvej" },
        { id: 2, name: "Etape A", parentProjectId: 1 },
        { id: 3, name: "Hus 1", parentProjectId: 2 },
      ],
    });
    const options = screen.getAllByRole("option");
    const etapeOption = options.find((o) => o.textContent?.includes("Etape A"))!;
    const blokOption = options.find((o) => o.textContent?.includes("Hus 1"))!;
    expect(etapeOption.textContent).toMatch(/^\s+Etape A/);
    expect(blokOption.textContent).toMatch(/^\s{2,}Hus 1/);
  });

  it("renders the approval log rail with real activity items", () => {
    renderTable({
      activity: [
        {
          id: 1,
          action: "approved",
          actorName: "Micheal",
          targetName: "Anders Jensen",
          projectName: "Villa Skovvej",
          date: "2026-08-31",
          createdAt: new Date(),
        },
      ],
    });
    expect(screen.getByText("Godkendelseslog")).toBeInTheDocument();
    expect(screen.getByText(/godkendte Anders Jensens registrering/)).toBeInTheDocument();
  });

  it("falls back to Alle instead of an empty table when the active Over 8t filter's last matching row disappears from refreshed props", () => {
    const overtimeEntries = [
      ...defaultProps.entries,
      {
        id: 2,
        userId: 2,
        userName: "Overtime Person",
        userAvatarUrl: null,
        projectId: 1,
        projectName: "Villa Skovvej",
        date: "2026-08-31",
        dayLabel: "Man, 31. Aug",
        startTime: "07:00",
        endTime: "18:00",
        hours: 11,
        activity: null,
        approvalStatus: "pending" as const,
        workType: "normal" as const,
        extraWorkCaseId: null,
        extraWorkCaseTitle: null,
      },
    ];
    const { rerender } = renderTable({ entries: overtimeEntries });
    fireEvent.click(screen.getByText(/Over 8t/));
    expect(screen.queryByText("Anders Jensen")).not.toBeInTheDocument();

    // Simulate router.refresh() delivering fresh props after the overtime
    // entry got approved/deleted elsewhere - it's gone, so its filter button
    // disappears too (count > 0 guard), which previously left `statusFilter`
    // stuck on "overtime" internally with no visible row and no way back.
    rerender(
      <ToastProvider>
        <TimerReviewTable {...defaultProps} entries={defaultProps.entries} />
      </ToastProvider>
    );
    expect(screen.queryByText(/Over 8t/)).not.toBeInTheDocument();
    expect(screen.getByText("Anders Jensen")).toBeInTheDocument();
  });

  it("clears a deleted entry from the selection, so Godkend Valgte doesn't try to approve an entry that no longer exists", async () => {
    renderTable();
    const row = screen.getByText("Anders Jensen").closest("tr")!;
    fireEvent.click(within(row).getByRole("checkbox"));
    expect(screen.getByRole("button", { name: /Godkend Valgte \(1\)$/ })).toBeInTheDocument();

    fireEvent.click(within(row).getByText("more_vert"));
    fireEvent.click(screen.getByText("Slet"));
    fireEvent.click(screen.getByText("Slet permanent"));

    await waitFor(() => expect(deleteTimeEntryAction).toHaveBeenCalledWith(1));
    expect(screen.getByRole("button", { name: /Godkend Valgte$/ })).toBeDisabled();
  });
});
