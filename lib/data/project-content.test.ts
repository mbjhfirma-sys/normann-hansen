import { describe, it, expect, afterEach } from "vitest";
import { createTestUser, createTestProject, deleteTestUser, deleteTestProject, deleteAllPhotosForProject, deleteAllDocumentsForProject, deleteAllNotesForProject } from "@/db/test-helpers";
import { listProjectPhotos, createProjectPhoto } from "./photos";
import { listProjectDocuments, createProjectDocument } from "./documents";
import { listProjectNotes, createProjectNote } from "./notes";
import type { AppSession } from "./session";

const cleanupUsers: number[] = [];
const cleanupProjects: number[] = [];

afterEach(async () => {
  for (const id of cleanupProjects.splice(0)) {
    await deleteAllPhotosForProject(id);
    await deleteAllDocumentsForProject(id);
    await deleteAllNotesForProject(id);
    await deleteTestProject(id);
  }
  for (const id of cleanupUsers.splice(0)) await deleteTestUser(id);
});

function ownerSession(id: number): AppSession {
  return { user: { id, role: "owner" } };
}
function carpenterSession(id: number): AppSession {
  return { user: { id, role: "carpenter" } };
}

describe("project content data layer", () => {
  it("creates and lists photos, documents, and notes for an authorized session", async () => {
    const owner = await createTestUser({ role: "owner" });
    cleanupUsers.push(owner.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await createProjectPhoto(ownerSession(owner.id), project.id, { blobUrl: "https://blob.test/photo.jpg", note: "Gavl" });
    const photos = await listProjectPhotos(ownerSession(owner.id), project.id);
    expect(photos).toHaveLength(1);
    expect(photos[0].note).toBe("Gavl");

    await createProjectDocument(ownerSession(owner.id), project.id, { blobUrl: "https://blob.test/doc.pdf", filename: "tegning.pdf" });
    const documents = await listProjectDocuments(ownerSession(owner.id), project.id);
    expect(documents).toHaveLength(1);
    expect(documents[0].filename).toBe("tegning.pdf");

    await createProjectNote(ownerSession(owner.id), project.id, "Der mangler 6 stk. 45x195.");
    const notes = await listProjectNotes(ownerSession(owner.id), project.id);
    expect(notes).toHaveLength(1);
    expect(notes[0].userName).toBe(owner.name);
  }, 15000);

  it("rejects a carpenter not assigned to the project", async () => {
    const carpenter = await createTestUser({ role: "carpenter" });
    cleanupUsers.push(carpenter.id);
    const project = await createTestProject();
    cleanupProjects.push(project.id);

    await expect(listProjectPhotos(carpenterSession(carpenter.id), project.id)).rejects.toThrow("Not authorized");
    await expect(listProjectDocuments(carpenterSession(carpenter.id), project.id)).rejects.toThrow("Not authorized");
    await expect(listProjectNotes(carpenterSession(carpenter.id), project.id)).rejects.toThrow("Not authorized");
  });
});
