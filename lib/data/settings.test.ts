import { describe, it, expect, afterEach } from "vitest";
import {
  createTestUser,
  deleteTestUser,
  deleteAllCompanySettings,
} from "@/db/test-helpers";
import { getCompanySettings, updateCompanySettings, updatePassword } from "./settings";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];

afterEach(async () => {
  await deleteAllCompanySettings();
  for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
});

function ownerSession(id: number): AppSession {
  return { user: { id, role: "owner" } };
}
function carpenterSession(id: number): AppSession {
  return { user: { id, role: "carpenter" } };
}

describe("company settings", () => {
  it("returns null when no settings exist yet", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    const settings = await getCompanySettings(ownerSession(owner.id));
    expect(settings).toBeNull();
  });

  it("creates settings on first update, then updates the same row on subsequent calls", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    const created = await updateCompanySettings(ownerSession(owner.id), {
      name: "Normann & Hansen",
      cvr: "DK12345678",
    });
    expect(created.name).toBe("Normann & Hansen");

    const updated = await updateCompanySettings(ownerSession(owner.id), {
      name: "Normann & Hansen ApS",
    });
    expect(updated.id).toBe(created.id);
    expect(updated.name).toBe("Normann & Hansen ApS");
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await expect(getCompanySettings(carpenterSession(carpenter.id))).rejects.toThrow("Not authorized");
    await expect(
      updateCompanySettings(carpenterSession(carpenter.id), { name: "X" })
    ).rejects.toThrow("Not authorized");
  });
});

describe("updatePassword", () => {
  it("changes the password when the current password is correct", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    await updatePassword(ownerSession(owner.id), "test-password", "new-password-123");
    // No throw means success; a second change back confirms the new password round-trips
    // by requiring it as the "current" password this time.
    await expect(
      updatePassword(ownerSession(owner.id), "new-password-123", "another-password")
    ).resolves.toBeUndefined();
  });

  it("rejects an incorrect current password", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    await expect(
      updatePassword(ownerSession(owner.id), "wrong-password", "new-password-123")
    ).rejects.toThrow("Forkert nuværende adgangskode");
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await expect(
      updatePassword(carpenterSession(carpenter.id), "test-password", "new-password")
    ).rejects.toThrow("Not authorized");
  });
});
