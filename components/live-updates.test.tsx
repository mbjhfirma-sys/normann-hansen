import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { LiveUpdates } from "./live-updates";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));

const { bind, unbind, unsubscribe, disconnect, subscribe, PusherMock } = vi.hoisted(() => {
  const bind = vi.fn();
  const unbind = vi.fn();
  const unsubscribe = vi.fn();
  const disconnect = vi.fn();
  const subscribe = vi.fn(() => ({ bind, unbind }));
  const PusherMock = vi.fn().mockImplementation(function PusherMock() {
    return { subscribe, unsubscribe, disconnect };
  });
  return { bind, unbind, unsubscribe, disconnect, subscribe, PusherMock };
});
vi.mock("pusher-js", () => ({ default: PusherMock }));

function setVisibility(state: "visible" | "hidden") {
  Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}

function emitChanged() {
  const call = bind.mock.calls.find(([event]) => event === "changed");
  if (!call) throw new Error("no 'changed' handler bound");
  call[1]();
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("NEXT_PUBLIC_PUSHER_KEY", "test-key");
  vi.stubEnv("NEXT_PUBLIC_PUSHER_CLUSTER", "eu");
  setVisibility("visible");
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("LiveUpdates", () => {
  it("does not refresh immediately on mount", () => {
    render(<LiveUpdates />);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("calls router.refresh() once per changed event while visible, after the coalescing delay", () => {
    render(<LiveUpdates />);
    emitChanged();
    expect(refresh).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("coalesces a burst of events into a single refresh", () => {
    render(<LiveUpdates />);
    emitChanged();
    emitChanged();
    emitChanged();
    vi.advanceTimersByTime(300);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("ignores a changed event received while the tab is hidden", () => {
    render(<LiveUpdates />);
    setVisibility("hidden");
    emitChanged();
    vi.advanceTimersByTime(300);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("refreshes immediately when the tab becomes visible again, then resumes reacting live", () => {
    render(<LiveUpdates />);
    setVisibility("hidden");
    setVisibility("visible");
    expect(refresh).toHaveBeenCalledTimes(1);

    emitChanged();
    vi.advanceTimersByTime(300);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it("unbinds, unsubscribes, and disconnects on unmount", () => {
    const { unmount } = render(<LiveUpdates />);
    unmount();
    expect(unbind).toHaveBeenCalledWith("changed", expect.any(Function));
    expect(unsubscribe).toHaveBeenCalledWith("app-updates");
    expect(disconnect).toHaveBeenCalled();
  });

  it("does nothing and does not throw when Pusher env vars are missing", () => {
    vi.stubEnv("NEXT_PUBLIC_PUSHER_KEY", "");
    expect(() => render(<LiveUpdates />)).not.toThrow();
    expect(PusherMock).not.toHaveBeenCalled();
  });
});
