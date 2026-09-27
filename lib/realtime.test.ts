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
});
