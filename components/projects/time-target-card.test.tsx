import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";
import { TimeTargetCard, FLASH_DURATION_MS } from "./time-target-card";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("TimeTargetCard", () => {
  it("renders nothing when no target is set", () => {
    const { container } = render(
      <TimeTargetCard targetMinutes={null} productionMinutes={1000} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("names which project/etape/blok the target applies to", () => {
    render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={165 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />);
    expect(screen.getByText("Blok 3")).toBeInTheDocument();
  });

  it("shows hours remaining and the potential bonus when under target", () => {
    render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={165 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />);
    expect(screen.getByText(/35(,0)? timer tilbage/)).toBeInTheDocument();
    expect(screen.getByText("Potentiel bonus").nextSibling?.textContent).toMatch(/35(,0)? timer/);
  });

  it("shows 'På mål' with zero potential bonus when exactly on target", () => {
    render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={200 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />);
    expect(screen.getByText("På mål")).toBeInTheDocument();
  });

  it("shows hours over target (not just '0 tilbage') and zero potential bonus when over", () => {
    render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={215 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />);
    expect(screen.getByText(/15(,0)? timer over tidsmål/)).toBeInTheDocument();
    expect(screen.queryByText(/tilbage/)).not.toBeInTheDocument();
  });

  it("hides the extra-work row when there is none", () => {
    render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={165 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />);
    expect(screen.queryByText(/[Ee]kstraarbejde/)).not.toBeInTheDocument();
  });

  it("shows extra work separately without it affecting the balance shown", () => {
    // Target 200h, production 215h, extra 12h -> total 227h, still 15h over target.
    render(
      <TimeTargetCard targetMinutes={200 * 60} productionMinutes={215 * 60} extraMinutes={12 * 60} projectName="Blok 3" bonusRatePerHour={25} />
    );
    expect(screen.getByText(/15(,0)? timer over tidsmål/)).toBeInTheDocument();
    expect(screen.getByText(/12(,0)? t/)).toBeInTheDocument();
  });

  it("prints an uncapped percentage beyond 100", () => {
    render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={215 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />);
    expect(screen.getByText(/107,5\s?%/)).toBeInTheDocument();
  });

  it("shows a live-updating badge", () => {
    render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={165 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />);
    expect(screen.getByText("Opdateres live")).toBeInTheDocument();
  });

  describe("bonus amount in kroner", () => {
    it("shows potential bonus hours converted to kroner at the given rate", () => {
      // 35h potential bonus at 25 kr/hour -> 875 kr.
      render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={165 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />);
      expect(screen.getByText(/875\s*kr/)).toBeInTheDocument();
    });

    it("reflects a different configured rate", () => {
      // 35h potential bonus at 30 kr/hour -> 1050 kr.
      render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={165 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={30} />);
      expect(screen.getByText(/1[.,]?050\s*kr/)).toBeInTheDocument();
    });

    it("shows 0 kr, not a negative amount, once over target", () => {
      render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={215 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />);
      expect(screen.getByText(/0\s*kr/)).toBeInTheDocument();
      expect(screen.queryByText(/-\d/)).not.toBeInTheDocument();
    });
  });

  describe("flash on change", () => {
    it("does not flash on the initial render", () => {
      render(<TimeTargetCard targetMinutes={200 * 60} productionMinutes={165 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />);
      expect(screen.getByText(/165(,0)? t/)).not.toHaveClass("bg-primary/10");
    });

    it("flashes the 'Brugt' value when production hours change (e.g. after a live refresh), then fades", () => {
      const { rerender } = render(
        <TimeTargetCard targetMinutes={200 * 60} productionMinutes={165 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />
      );

      rerender(
        <TimeTargetCard targetMinutes={200 * 60} productionMinutes={172.5 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />
      );
      expect(screen.getByText(/172,5? t/)).toHaveClass("bg-primary/10");

      act(() => {
        vi.advanceTimersByTime(FLASH_DURATION_MS);
      });
      expect(screen.getByText(/172,5? t/)).not.toHaveClass("bg-primary/10");
    });

    it("does not flash the 'Brugt' value when a re-render carries the same production hours", () => {
      const { rerender } = render(
        <TimeTargetCard targetMinutes={200 * 60} productionMinutes={165 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />
      );
      rerender(
        <TimeTargetCard targetMinutes={200 * 60} productionMinutes={165 * 60} extraMinutes={0} projectName="Blok 3" bonusRatePerHour={25} />
      );
      expect(screen.getByText(/165(,0)? t/)).not.toHaveClass("bg-primary/10");
    });
  });
});
