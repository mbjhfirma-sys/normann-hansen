import { describe, it, expect, vi, beforeEach } from "vitest";

const { trigger } = vi.hoisted(() => ({ trigger: vi.fn() }));
vi.mock("pusher", () => ({
  default: vi.fn().mockImplementation(function PusherMock() {
    return { trigger };
  }),
}));

import { notifyChange } from "./realtime";

describe("notifyChange", () => {
  beforeEach(() => {
    trigger.mockReset();
  });

  it("triggers the changed event on the app-updates channel", () => {
    trigger.mockResolvedValueOnce(undefined);
    notifyChange();
    expect(trigger).toHaveBeenCalledWith("app-updates", "changed", {});
  });

  it("does not throw when the trigger call rejects", () => {
    trigger.mockRejectedValueOnce(new Error("network down"));
    expect(() => notifyChange()).not.toThrow();
  });

  it("does not throw when the trigger call throws synchronously", () => {
    trigger.mockImplementationOnce(() => {
      throw new TypeError("The \"key\" argument must be of type string");
    });
    expect(() => notifyChange()).not.toThrow();
  });

  it("does not construct a client or throw when a Pusher env var is missing", async () => {
    vi.resetModules();
    vi.stubEnv("PUSHER_SECRET", "");
    const { notifyChange: notifyChangeWithoutSecret } = await import("./realtime");
    expect(() => notifyChangeWithoutSecret()).not.toThrow();
    expect(trigger).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });
});
