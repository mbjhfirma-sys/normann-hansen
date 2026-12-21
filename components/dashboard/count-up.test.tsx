import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";
import { CountUp } from "./count-up";

describe("CountUp", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("ends on the exact target value", () => {
    vi.useFakeTimers();
    render(<CountUp value={4} />);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText("4")).toBeInTheDocument();
  });

  it("renders the target value immediately with no animation when reduced motion is preferred", () => {
    window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    render(<CountUp value={7} />);
    expect(screen.getByText("7")).toBeInTheDocument();
  });

  it("clears its interval on unmount without throwing", () => {
    vi.useFakeTimers();
    const { unmount } = render(<CountUp value={10} />);
    unmount();
    expect(() => vi.runAllTimers()).not.toThrow();
  });
});
