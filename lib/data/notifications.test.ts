import { describe, it, expect, afterEach } from "vitest";
import {
  createTestUser,
  createTestProject,
  deleteTestUser,
  deleteTestProject,
  deleteAllAssignmentsForProject,
  deleteAllMaterialRequestsForProject,
} from "@/db/test-helpers";
import { projectAssignments } from "@/db/schema";
import { db } from "@/db";
import { requestMaterial } from "./materials";
import { getNotifications } from "./notifications";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];
const cleanupProjects: number[] = [];

afterEach(async () => {
  const projectIds = cleanupProjects.splice(0);
  const userIds = cleanupUsers.splice(0);
  await Promise.all(projectIds.map(deleteAllMaterialRequestsForProject));
  await Promise.all(projectIds.map(deleteAllAssignmentsForProject));
  await Promise.all(projectIds.map(deleteTestProject));
  await Promise.all(userIds.map(deleteTestUser));
});

function sessionFor(user: { id: number; role: "owner" | "carpenter" }): AppSession {
  return { user: { id: user.id, role: user.role } };
}

describe("getNotifications", () => {
  it("surfaces a pending material request, pointing at /materialer", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);
    await db.insert(projectAssignments).values({ projectId: project.id, userId: carpenter.id });

    const request = await requestMaterial(sessionFor(carpenter), project.id, {
      item: "Skruer",
      quantity: "2 bokse",
      urgency: "urgent",
    });

    const notifications = await getNotifications(sessionFor(owner));
    const note = notifications.find((n) => n.id === `material-${request.id}`);

    expect(note).toBeDefined();
    expect(note!.kind).toBe("material_pending");
    expect(note!.href).toBe("/materialer");
    expect(note!.message).toContain("Skruer");
    expect(note!.message).toContain("haster");
  });
});
