import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SummaryCards } from "./summary-cards";

describe("SummaryCards", () => {
  it("formats total minutes as Danish-style decimal hours and shows the shift ratio", () => {
    render(
      <SummaryCards
        onShiftCount={5}
        totalCarpenters={6}
        activeProjectsCount={3}
        totalMinutesToday={90}
        missingRegistrationsCount={1}
      />
    );
    expect(screen.getByText("1,5")).toBeInTheDocument();
    expect(screen.getByText("t")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("/ 6")).toBeInTheDocument();
  });

  it("renders all four Danish KPI labels", () => {
    render(
      <SummaryCards
        onShiftCount={5}
        totalCarpenters={6}
        activeProjectsCount={3}
        totalMinutesToday={90}
        missingRegistrationsCount={1}
      />
    );
    expect(screen.getByText("Medarbejdere på arbejde")).toBeInTheDocument();
    expect(screen.getByText("Aktive projekter")).toBeInTheDocument();
    expect(screen.getByText("Timer i dag")).toBeInTheDocument();
    expect(screen.getByText("Manglende registreringer")).toBeInTheDocument();
  });

  it("shows the active project count", () => {
    render(
      <SummaryCards
        onShiftCount={5}
        totalCarpenters={6}
        activeProjectsCount={3}
        totalMinutesToday={90}
        missingRegistrationsCount={1}
      />
    );
    expect(screen.getByText("3")).toBeInTheDocument();
  });
});
