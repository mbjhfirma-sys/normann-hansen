import { describe, it, expect, afterEach } from "vitest";
import { createTestUser, deleteTestUser } from "@/db/test-helpers";
import { listExternalContacts, createExternalContact, deleteExternalContact } from "./external-contacts";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];

afterEach(async () => {
  for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
});

function ownerSession(id: number): AppSession {
  return { user: { id, role: "owner" } };
}
function carpenterSession(id: number): AppSession {
  return { user: { id, role: "carpenter" } };
}

describe("createExternalContact / listExternalContacts", () => {
  it("lets the owner create one, and both roles can list it", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    const created = await createExternalContact(ownerSession(owner.id), {
      name: "Test Pedel",
      title: "Ejendomsfunktionær",
      phone: "22 43 49 28",
    });

    try {
      expect(created.name).toBe("Test Pedel");

      const fromOwner = await listExternalContacts(ownerSession(owner.id));
      expect(fromOwner.some((c) => c.id === created.id)).toBe(true);

      const fromCarpenter = await listExternalContacts(carpenterSession(carpenter.id));
      const found = fromCarpenter.find((c) => c.id === created.id);
      expect(found).toEqual({ id: created.id, name: "Test Pedel", title: "Ejendomsfunktionær", phone: "22 43 49 28", createdAt: found!.createdAt });
    } finally {
      await deleteExternalContact(ownerSession(owner.id), created.id);
    }
  });

  it("rejects a carpenter session for create and delete", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);

    await expect(
      createExternalContact(carpenterSession(carpenter.id), { name: "X" })
    ).rejects.toThrow("Not authorized");
    await expect(deleteExternalContact(carpenterSession(carpenter.id), 999999)).rejects.toThrow("Not authorized");
  });

  it("rejects a blank name", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    await expect(createExternalContact(ownerSession(owner.id), { name: "   " })).rejects.toThrow("Navn er påkrævet");
  });

  it("deleting removes it from the list", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);

    const created = await createExternalContact(ownerSession(owner.id), { name: "Temp Contact" });
    await deleteExternalContact(ownerSession(owner.id), created.id);

    const list = await listExternalContacts(ownerSession(owner.id));
    expect(list.some((c) => c.id === created.id)).toBe(false);
  });
});
