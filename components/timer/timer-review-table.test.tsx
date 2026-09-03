import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/toast";
import { TimerReviewTable } from "./timer-review-table";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

const approveTimeEntriesAction = vi.fn().mockResolvedValue(undefined);
vi.mock("@/app/(owner)/timer/actions", () => ({
  approveTimeEntriesAction: (...args: unknown[]) => approveTimeEntriesAction(...args),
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
    },
  ],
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
});
