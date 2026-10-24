import { describe, it, expect, afterEach } from "vitest";
import { eq } from "drizzle-orm";
import { getRecentActivity } from "./dashboard";
import { createExtraWorkCase } from "./extra-work";
import { createTestUser, createTestProject, deleteTestUser, deleteTestProject } from "@/db/test-helpers";
import { db } from "@/db";
import { timeEntries, extraWorkCases } from "@/db/schema";
import type { AppSession } from "./session";

function ownerSession(id: number): AppSession {
  return { user: { id, role: "owner" } };
}

function carpenterSession(id: number): AppSession {
  return { user: { id, role: "carpenter" } };
}

describe("getRecentActivity", () => {
  const cleanupUsers: number[] = [];
  const cleanupProjects: number[] = [];

  afterEach(async () => {
    for (const id of cleanupProjects.splice(0)) await deleteTestProject(id);
    for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
  });

  it("rejects a carpenter session", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    await expect(getRecentActivity(carpenterSession(carpenter.id))).rejects.toThrow("Not authorized");
  });

  it("describes an ordinary logged entry as hours logged on the project, not a check-in", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    const [entry] = await db
      .insert(timeEntries)
      .values({
        userId: carpenter.id,
        projectId: project.id,
        type: "work",
        startedAt: new Date(),
        endedAt: new Date(),
      })
      .returning();

    try {
      const activity = await getRecentActivity(ownerSession(owner.id));
      const item = activity.find((a) => a.message.includes(carpenter.name));
      expect(item?.message).toBe(`${carpenter.name} loggede timer på ${project.name}`);
      expect(item?.message).not.toContain("tjekkede ind");
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.id, entry.id));
    }
  });

  it("labels an extra-work entry by its case title, not the underlying project, so it isn't mistaken for ordinary project work", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    const workCase = await createExtraWorkCase(ownerSession(owner.id), { projectId: project.id, title: "Opretning af tagflade" });

    try {
      await db.insert(timeEntries).values({
        userId: carpenter.id,
        projectId: project.id,
        extraWorkCaseId: workCase.id,
        type: "work",
        startedAt: new Date(),
        endedAt: new Date(),
        bonusEligible: false,
      });

      const activity = await getRecentActivity(ownerSession(owner.id));
      const item = activity.find((a) => a.message.includes(carpenter.name));
      expect(item?.message).toBe(`${carpenter.name} loggede ekstra arbejde: Opretning af tagflade (${project.name})`);
    } finally {
      await db.delete(timeEntries).where(eq(timeEntries.userId, carpenter.id));
      await db.delete(extraWorkCases).where(eq(extraWorkCases.id, workCase.id));
    }
  });
});
