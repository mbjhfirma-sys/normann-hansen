import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MarkRead } from "./mark-read";

describe("MarkRead", () => {
  it("fires the action once on mount", async () => {
    const action = vi.fn().mockResolvedValue(undefined);
    render(<MarkRead action={action} />);

    expect(action).toHaveBeenCalledTimes(1);
  });

  it("does not re-fire on a re-render with the same key", async () => {
    const action = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(<MarkRead action={action} />);
    rerender(<MarkRead action={action} />);

    expect(action).toHaveBeenCalledTimes(1);
  });

  it("fires again when remounted (simulating a changed key)", () => {
    const action = vi.fn().mockResolvedValue(undefined);
    const { unmount } = render(<MarkRead action={action} />);
    unmount();
    render(<MarkRead action={action} />);

    expect(action).toHaveBeenCalledTimes(2);
  });
});
