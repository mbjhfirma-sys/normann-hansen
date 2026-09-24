import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { WeekHoursBreakdown } from "./week-hours-breakdown";

const days = [
  { label: "Mandag", date: "2026-09-21", totalMinutes: 480 },
  { label: "Tirsdag", date: "2026-09-22", totalMinutes: 0 },
  { label: "Onsdag", date: "2026-09-23", totalMinutes: 240 },
];

describe("WeekHoursBreakdown", () => {
  it("links a past day to its edit page", () => {
    render(<WeekHoursBreakdown days={days} todayDate="2026-09-23" />);
    expect(screen.getByRole("link", { name: /Mandag/ })).toHaveAttribute("href", "/mine-timer/2026-09-21");
  });

  it("links today to its edit page too", () => {
    render(<WeekHoursBreakdown days={days} todayDate="2026-09-23" />);
    expect(screen.getByRole("link", { name: /Onsdag/ })).toHaveAttribute("href", "/mine-timer/2026-09-23");
  });

  it("does not link a future day", () => {
    render(<WeekHoursBreakdown days={days} todayDate="2026-09-21" />);
    // Onsdag (2026-09-23) is after todayDate here, so it must not be a link.
    expect(screen.queryByRole("link", { name: /Onsdag/ })).not.toBeInTheDocument();
    expect(screen.getByText("Onsdag")).toBeInTheDocument();
  });
});
