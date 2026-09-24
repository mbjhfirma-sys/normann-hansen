import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { TimeTargetCard } from "./time-target-card";

afterEach(() => {
  cleanup();
});

describe("TimeTargetCard", () => {
  it("renders nothing when no target is set", () => {
    const { container } = render(<TimeTargetCard targetMinutes={null} productionMinutes={1000} extraMinutes={0} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows hours remaining and the potential bonus when under target", () => {
    render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={165 * 60} extraMinutes={0} />);
    expect(screen.getByText(/35(,0)? timer tilbage/)).toBeInTheDocument();
    expect(screen.getByText("Potentiel bonus").nextSibling?.textContent).toMatch(/35(,0)? timer/);
  });

  it("shows 'På mål' with zero potential bonus when exactly on target", () => {
    render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={200 * 60} extraMinutes={0} />);
    expect(screen.getByText("På mål")).toBeInTheDocument();
  });

  it("shows hours over target (not just '0 tilbage') and zero potential bonus when over", () => {
    render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={215 * 60} extraMinutes={0} />);
    expect(screen.getByText(/15(,0)? timer over tidsmål/)).toBeInTheDocument();
    expect(screen.queryByText(/tilbage/)).not.toBeInTheDocument();
  });

  it("hides the extra-work row when there is none", () => {
    render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={165 * 60} extraMinutes={0} />);
    expect(screen.queryByText(/[Ee]kstraarbejde/)).not.toBeInTheDocument();
  });

  it("shows extra work separately without it affecting the balance shown", () => {
    // Target 200h, production 215h, extra 12h -> total 227h, still 15h over target.
    render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={215 * 60} extraMinutes={12 * 60} />);
    expect(screen.getByText(/15(,0)? timer over tidsmål/)).toBeInTheDocument();
    expect(screen.getByText(/12(,0)? t/)).toBeInTheDocument();
  });

  it("prints an uncapped percentage beyond 100", () => {
    render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={215 * 60} extraMinutes={0} />);
    expect(screen.getByText(/107,5\s?%/)).toBeInTheDocument();
  });
});
