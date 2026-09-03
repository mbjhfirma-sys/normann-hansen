import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { TimerPageHeader } from "./timer-page-header";

const defaultProps = {
  title: "Tidsregistrering",
  weekLabel: "Uge 42 (16.–22. okt)",
  todayHref: "/timer?week=2026-08-31",
  prevHref: "/timer?week=2026-08-24",
  nextHref: "/timer?week=2026-09-07",
  onExportCsv: vi.fn(),
  onApproveSelected: vi.fn(),
  selectedCount: 0,
  approving: false,
};

describe("TimerPageHeader", () => {
  it("renders the title and week label", () => {
    render(<TimerPageHeader {...defaultProps} />);
    expect(screen.getByText("Tidsregistrering")).toBeInTheDocument();
    expect(screen.getByText("Uge 42 (16.–22. okt)")).toBeInTheDocument();
  });

  it("points the week-nav pill's three links at the same navigation targets passed in as hrefs", () => {
    render(<TimerPageHeader {...defaultProps} />);
    expect(screen.getByRole("link", { name: "Forrige uge" })).toHaveAttribute("href", defaultProps.prevHref);
    expect(screen.getByRole("link", { name: "I dag" })).toHaveAttribute("href", defaultProps.todayHref);
    expect(screen.getByRole("link", { name: "Næste uge" })).toHaveAttribute("href", defaultProps.nextHref);
  });

  it("calls onExportCsv when Eksportér CSV is clicked", () => {
    const onExportCsv = vi.fn();
    render(<TimerPageHeader {...defaultProps} onExportCsv={onExportCsv} />);
    fireEvent.click(screen.getByRole("button", { name: /Eksportér CSV/ }));
    expect(onExportCsv).toHaveBeenCalledTimes(1);
  });

  it("disables Godkend Valgte and hides the count when nothing is selected", () => {
    render(<TimerPageHeader {...defaultProps} selectedCount={0} />);
    const button = screen.getByRole("button", { name: /Godkend Valgte$/ });
    expect(button).toBeDisabled();
  });

  it("enables Godkend Valgte and shows the selection count when entries are selected", () => {
    const onApproveSelected = vi.fn();
    render(<TimerPageHeader {...defaultProps} selectedCount={3} onApproveSelected={onApproveSelected} />);
    const button = screen.getByRole("button", { name: /Godkend Valgte \(3\)$/ });
    expect(button).not.toBeDisabled();
    fireEvent.click(button);
    expect(onApproveSelected).toHaveBeenCalledTimes(1);
  });

  it("disables Godkend Valgte while approving even if entries are selected", () => {
    render(<TimerPageHeader {...defaultProps} selectedCount={2} approving={true} />);
    expect(screen.getByRole("button", { name: /Godkend Valgte \(2\)$/ })).toBeDisabled();
  });
});
