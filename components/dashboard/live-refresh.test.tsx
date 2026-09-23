import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { LiveRefresh, REFRESH_INTERVAL_MS } from "./live-refresh";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  vi.useFakeTimers();
  setVisibility("visible");
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.useRealTimers();
});

describe("LiveRefresh", () => {
  it("does not refresh immediately on mount", () => {
    render(<LiveRefresh />);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("calls router.refresh() once per interval while the tab is visible", () => {
    render(<LiveRefresh />);
    vi.advanceTimersByTime(REFRESH_INTERVAL_MS);
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(REFRESH_INTERVAL_MS);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("stops polling while the tab is hidden", () => {
    render(<LiveRefresh />);
    setVisibility("hidden");
    vi.advanceTimersByTime(REFRESH_INTERVAL_MS * 3);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("refreshes immediately when the tab becomes visible again, then resumes polling", () => {
    render(<LiveRefresh />);
    setVisibility("hidden");
    setVisibility("visible");
    expect(refresh).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(REFRESH_INTERVAL_MS);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("stops polling entirely after unmount", () => {
    const { unmount } = render(<LiveRefresh />);
    unmount();
    vi.advanceTimersByTime(REFRESH_INTERVAL_MS * 3);
    expect(refresh).not.toHaveBeenCalled();
  });
});
