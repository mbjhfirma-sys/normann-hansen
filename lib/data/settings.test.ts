import { describe, it, expect, afterEach } from "vitest";
import {
  createTestUser,
  deleteTestUser,
  deleteAllCompanySettings,
} from "@/db/test-helpers";
import {
  getCompanySettings,
  updateCompanySettings,
  updatePassword,
  getWeeklyHoursTarget,
  updateWeeklyHoursTarget,
  getBonusRatePerHour,
  updateBonusRatePerHour,
  getOwnProfile,
  updateOwnProfile,
  updateMyPhone,
} from "./settings";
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

describe("weekly hours target", () => {
  it("defaults to 37 when no settings row exists yet", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    expect(await getWeeklyHoursTarget(ownerSession(owner.id))).toBe(37);
  });

  it("creates a settings row on first update and updates it afterwards, without touching other fields", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const session = ownerSession(owner.id);

    await updateCompanySettings(session, { name: "Normann & Hansen ApS", cvr: "DK12345678" });
    await updateWeeklyHoursTarget(session, 37);

    expect(await getWeeklyHoursTarget(session)).toBe(37);
    const settings = await getCompanySettings(session);
    expect(settings?.name).toBe("Normann & Hansen ApS");
    expect(settings?.cvr).toBe("DK12345678");
  });

  it("lets a carpenter read the target but not change it", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    expect(await getWeeklyHoursTarget(carpenterSession(carpenter.id))).toBe(37);
    await expect(updateWeeklyHoursTarget(carpenterSession(carpenter.id), 40)).rejects.toThrow("Not authorized");
  });
});

describe("bonus rate per hour", () => {
  it("defaults to 25 when no settings row exists yet", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    expect(await getBonusRatePerHour(ownerSession(owner.id))).toBe(25);
  });

  it("creates a settings row on first update and updates it afterwards, without touching other fields", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const session = ownerSession(owner.id);

    await updateCompanySettings(session, { name: "Normann & Hansen ApS", cvr: "DK12345678" });
    await updateBonusRatePerHour(session, 30);

    expect(await getBonusRatePerHour(session)).toBe(30);
    const settings = await getCompanySettings(session);
    expect(settings?.name).toBe("Normann & Hansen ApS");
    expect(settings?.cvr).toBe("DK12345678");
  });

  it("accepts a non-integer rate", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const session = ownerSession(owner.id);

    await updateBonusRatePerHour(session, 22.5);
    expect(await getBonusRatePerHour(session)).toBe(22.5);
  });

  it("lets a carpenter read the rate but not change it", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    expect(await getBonusRatePerHour(carpenterSession(carpenter.id))).toBe(25);
    await expect(updateBonusRatePerHour(carpenterSession(carpenter.id), 40)).rejects.toThrow("Not authorized");
  });
});

describe("own profile", () => {
  it("reads and updates the caller's own name, email, and phone", async () => {
    const owner = await createTestUser({ role: "owner", name: "Original Name" });
    cleanupUsers.push(owner.id);
    const session = ownerSession(owner.id);

    const before = await getOwnProfile(session);
    expect(before.name).toBe("Original Name");

    const updated = await updateOwnProfile(session, { name: "New Name", email: owner.email!, phone: "+45 20 00 00 00" });
    expect(updated.name).toBe("New Name");
    expect(updated.phone).toBe("+45 20 00 00 00");
  });

  it("rejects changing the email to one already used by another user", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const other = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(other.id);

    await expect(updateOwnProfile(ownerSession(owner.id), { name: "X", email: other.email! })).rejects.toThrow(
      "E-mailadressen er allerede i brug"
    );
  });

  it("changes the caller's own username, normalized to lowercase", async () => {
    const owner = await createTestUser({ role: "owner", username: "old_username" });
    cleanupUsers.push(owner.id);
    const session = ownerSession(owner.id);

    const updated = await updateOwnProfile(session, { name: "X", email: owner.email!, username: "NewUsername" });
    expect(updated.username).toBe("newusername");

    const after = await getOwnProfile(session);
    expect(after.username).toBe("newusername");
  });

  it("keeps the username unchanged when re-submitted as-is (case-insensitive)", async () => {
    const owner = await createTestUser({ role: "owner", username: "same_name" });
    cleanupUsers.push(owner.id);
    const session = ownerSession(owner.id);

    const updated = await updateOwnProfile(session, { name: "X", email: owner.email!, username: "Same_Name" });
    expect(updated.username).toBe("same_name");
  });

  it("rejects an invalid username", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    await expect(
      updateOwnProfile(ownerSession(owner.id), { name: "X", email: owner.email!, username: "ab" })
    ).rejects.toThrow("Ugyldigt brugernavn");
  });

  it("rejects changing the username to one already used by another user", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const other = await createTestUser({ role: "carpenter", username: "taken_username" });
    cleanupUsers.push(other.id);

    await expect(
      updateOwnProfile(ownerSession(owner.id), { name: "X", email: owner.email!, username: "taken_username" })
    ).rejects.toThrow("Brugernavnet er allerede i brug");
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

  it("lets a carpenter change their own password too", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await expect(
      updatePassword(carpenterSession(carpenter.id), "test-password", "new-password")
    ).resolves.toBeUndefined();
  });

  it("never touches another user's password, even one with a different role", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    // The carpenter's own session can only ever change the carpenter's own row -
    // there is no userId parameter for a caller to substitute the owner's id into.
    await updatePassword(carpenterSession(carpenter.id), "test-password", "carpenter-new-pw");
    await expect(updatePassword(ownerSession(owner.id), "test-password", "owner-new-pw")).resolves.toBeUndefined();
  });
});

describe("updateMyPhone", () => {
  it("sets and clears the caller's own phone number", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const session = carpenterSession(carpenter.id);

    const set = await updateMyPhone(session, "+45 20 30 40 50");
    expect(set.phone).toBe("+45 20 30 40 50");
    expect((await getOwnProfile(session)).phone).toBe("+45 20 30 40 50");

    const cleared = await updateMyPhone(session, "   ");
    expect(cleared.phone).toBeNull();
  });
});
