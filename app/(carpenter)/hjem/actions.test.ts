import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/data/session", () => ({
  requireSession: vi.fn().mockResolvedValue({ user: { id: 1, role: "carpenter" } }),
}));
vi.mock("@/lib/data/time-entries", () => ({ saveMyDayEntries: vi.fn() }));
vi.mock("@/lib/realtime", () => ({ notifyChange: vi.fn() }));

import { saveMyDayEntries } from "@/lib/data/time-entries";
import { notifyChange } from "@/lib/realtime";
import { saveMyDayEntriesAction } from "./actions";

describe("saveMyDayEntriesAction", () => {
  beforeEach(() => {
    vi.mocked(notifyChange).mockClear();
  });

  it("notifies once the save succeeds", async () => {
    vi.mocked(saveMyDayEntries).mockResolvedValueOnce([]);
    await saveMyDayEntriesAction([{ projectId: 1, hours: 4 }], "2026-09-28");
    expect(notifyChange).toHaveBeenCalledTimes(1);
  });

  it("does not notify when saving throws", async () => {
    vi.mocked(saveMyDayEntries).mockRejectedValueOnce(new Error("Du kan ikke registrere tid for en fremtidig dato"));
    await expect(saveMyDayEntriesAction([{ projectId: 1, hours: 4 }], "2099-01-01")).rejects.toThrow();
    expect(notifyChange).not.toHaveBeenCalled();
  });
});
