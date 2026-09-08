import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act, waitFor } from "@testing-library/react";
import { ToastProvider } from "@/components/ui/toast";
import { StatusCard } from "./status-card";
import { formatCopenhagenTime } from "@/lib/time";
import { clockInAction, startBreakAction, endBreakAction, clockOutAction } from "@/app/(carpenter)/hjem/actions";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock("@/app/(carpenter)/hjem/actions", () => ({
  clockInAction: vi.fn().mockResolvedValue(undefined),
  startBreakAction: vi.fn().mockResolvedValue(undefined),
  endBreakAction: vi.fn().mockResolvedValue(undefined),
  clockOutAction: vi.fn().mockResolvedValue(undefined),
}));

const defaultProps = {
  scheduledProjects: [{ id: 1, name: "Nyt tag" }],
  myProjects: [{ id: 1, name: "Nyt tag", address: "Strandvej 42" }],
  totalWorkMinutesToday: 0,
  activeSchedule: null,
  openExtraWorkCases: [],
};

function renderCard(overrides: Partial<React.ComponentProps<typeof StatusCard>>) {
  return render(
    <ToastProvider>
      <StatusCard status="not_started" openEntry={null} {...defaultProps} {...overrides} />
    </ToastProvider>
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("StatusCard", () => {
  it("shows the not_started shell with a project picker and Start arbejde CTA", () => {
    renderCard({ status: "not_started" });
    expect(screen.getByText("KLAR TIL AT STARTE")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start arbejde" })).toBeInTheDocument();
  });

  it("calls clockInAction with the selected project when Start arbejde is clicked", () => {
    renderCard({ status: "not_started" });
    fireEvent.click(screen.getByRole("button", { name: "Start arbejde" }));
    expect(clockInAction).toHaveBeenCalledWith(1);
  });

  it("hides the extra-work toggle when there are no open cases, and offers it when there are", () => {
    renderCard({ status: "not_started" });
    expect(screen.queryByText("Har du en ekstraopgave i stedet?")).not.toBeInTheDocument();

    renderCard({
      status: "not_started",
      openExtraWorkCases: [{ id: 9, title: "Flyt døråbning", projectName: "Nyt tag" }],
    });
    expect(screen.getByText("Har du en ekstraopgave i stedet?")).toBeInTheDocument();
  });

  it("switches to the case picker and calls clockInAction with the selected case id", () => {
    renderCard({
      status: "not_started",
      openExtraWorkCases: [{ id: 9, title: "Flyt døråbning", projectName: "Nyt tag" }],
    });

    fireEvent.click(screen.getByText("Har du en ekstraopgave i stedet?"));
    expect(screen.getByText("Flyt døråbning (Nyt tag)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Start arbejde" }));
    expect(clockInAction).toHaveBeenCalledWith(0, 9);
  });

  it("shows the same KLAR TIL AT STARTE shell for absent", () => {
    renderCard({ status: "absent" });
    expect(screen.getByText("KLAR TIL AT STARTE")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start arbejde" })).toBeInTheDocument();
  });

  it("shows an empty-state message when the carpenter has no assigned project", () => {
    renderCard({ status: "not_started", scheduledProjects: [], myProjects: [] });
    expect(screen.getByText("Du er ikke tilknyttet noget projekt endnu.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("shows the active timer as hours:minutes in the ring and updates as time passes", () => {
    const startedAt = new Date("2026-09-07T05:00:00.000Z");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-07T09:12:00.000Z")); // 4h12m elapsed

    renderCard({
      status: "working",
      openEntry: { id: 1, type: "work", projectId: 1, projectName: "Nyt tag", startedAt, extraWorkCaseId: null, extraWorkCaseTitle: null },
    });

    expect(screen.getByText("ARBEJDSDAG I GANG")).toBeInTheDocument();
    expect(screen.getByText("4:12")).toBeInTheDocument();
    expect(screen.getByText("Strandvej 42")).toBeInTheDocument();
    expect(screen.getByText(`Startet ${formatCopenhagenTime(startedAt)}`)).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(screen.getByText("4:13")).toBeInTheDocument();
  });

  it("resyncs immediately on visibilitychange, without waiting for the next interval tick", () => {
    const startedAt = new Date("2026-09-07T05:00:00.000Z");
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-07T09:12:00.000Z")); // 4h12m elapsed

    renderCard({
      status: "working",
      openEntry: { id: 1, type: "work", projectId: 1, projectName: "Nyt tag", startedAt, extraWorkCaseId: null, extraWorkCaseTitle: null },
    });
    expect(screen.getByText("4:12")).toBeInTheDocument();

    // Simulate the tab being backgrounded for 10 minutes: real/system time moves
    // on, but the interval never ticks (mobile browsers suspend it while hidden)
    // - only a visibilitychange (returning to the tab) should catch it up.
    vi.setSystemTime(new Date("2026-09-07T09:22:00.000Z")); // +10 min, no ticks fired
    expect(screen.getByText("4:12")).toBeInTheDocument(); // still stale before resync

    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(screen.getByText("4:22")).toBeInTheDocument();
  });

  it("shows the percentage of the scheduled shift elapsed when a schedule exists", () => {
    const startedAt = new Date("2026-09-07T05:00:00.000Z");
    vi.useFakeTimers();
    // 2h elapsed (both instants are plain UTC Dates - no timezone conversion
    // is involved in this calculation) into an 8h (07:00-15:00) shift = 25%.
    vi.setSystemTime(new Date("2026-09-07T07:00:00.000Z"));

    renderCard({
      status: "working",
      openEntry: { id: 1, type: "work", projectId: 1, projectName: "Nyt tag", startedAt, extraWorkCaseId: null, extraWorkCaseTitle: null },
      activeSchedule: { startTime: "07:00", endTime: "15:00" },
    });

    expect(screen.getByText("25% af planlagt vagt")).toBeInTheDocument();
  });

  it("omits the shift-percentage line when there is no schedule for today", () => {
    renderCard({
      status: "working",
      openEntry: { id: 1, type: "work", projectId: 1, projectName: "Nyt tag", startedAt: new Date(), extraWorkCaseId: null, extraWorkCaseTitle: null },
      activeSchedule: null,
    });
    expect(screen.queryByText(/af planlagt vagt/)).not.toBeInTheDocument();
  });

  it("calls startBreakAction when PAUSE is clicked in the working state", async () => {
    renderCard({
      status: "working",
      openEntry: { id: 1, type: "work", projectId: 1, projectName: "Nyt tag", startedAt: new Date(), extraWorkCaseId: null, extraWorkCaseTitle: null },
    });
    fireEvent.click(screen.getByRole("button", { name: /PAUSE/ }));
    await waitFor(() => expect(startBreakAction).toHaveBeenCalled());
  });

  it("calls clockOutAction when STOP ARBEJDE is clicked in the working state", async () => {
    renderCard({
      status: "working",
      openEntry: { id: 1, type: "work", projectId: 1, projectName: "Nyt tag", startedAt: new Date(), extraWorkCaseId: null, extraWorkCaseTitle: null },
    });
    fireEvent.click(screen.getByRole("button", { name: /STOP ARBEJDE/ }));
    await waitFor(() => expect(clockOutAction).toHaveBeenCalled());
  });

  it("shows the on_break state with a Pause startet line", () => {
    const startedAt = new Date("2026-09-07T09:00:00.000Z");
    renderCard({
      status: "on_break",
      openEntry: { id: 2, type: "break", projectId: 1, projectName: "Nyt tag", startedAt, extraWorkCaseId: null, extraWorkCaseTitle: null },
    });

    expect(screen.getByText("PÅ PAUSE")).toBeInTheDocument();
    expect(screen.getByText(`Pause startet ${formatCopenhagenTime(startedAt)}`)).toBeInTheDocument();
  });

  it("calls endBreakAction when Genoptag arbejde is clicked in the on_break state", async () => {
    renderCard({
      status: "on_break",
      openEntry: { id: 2, type: "break", projectId: 1, projectName: "Nyt tag", startedAt: new Date(), extraWorkCaseId: null, extraWorkCaseTitle: null },
    });
    fireEvent.click(screen.getByRole("button", { name: "Genoptag arbejde" }));
    await waitFor(() => expect(endBreakAction).toHaveBeenCalled());
  });

  it("calls clockOutAction when Afslut arbejdsdag is clicked in the on_break state", async () => {
    renderCard({
      status: "on_break",
      openEntry: { id: 2, type: "break", projectId: 1, projectName: "Nyt tag", startedAt: new Date(), extraWorkCaseId: null, extraWorkCaseTitle: null },
    });
    fireEvent.click(screen.getByRole("button", { name: "Afslut arbejdsdag" }));
    await waitFor(() => expect(clockOutAction).toHaveBeenCalled());
  });

  it("shows the finished state with a total-hours summary and no action buttons", () => {
    renderCard({ status: "finished", openEntry: null, totalWorkMinutesToday: 450 });
    expect(screen.getByText("ARBEJDSDAG AFSLUTTET")).toBeInTheDocument();
    expect(screen.getByText("7,5 timer")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
