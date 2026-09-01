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
    expect(screen.getByText("1,5 t")).toBeInTheDocument();
    expect(screen.getByText("5 / 6")).toBeInTheDocument();
  });
});
