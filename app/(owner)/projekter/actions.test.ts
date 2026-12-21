import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/data/session", () => ({
  requireOwnerSession: vi.fn().mockResolvedValue({ user: { id: 1, role: "owner" } }),
}));
vi.mock("@/lib/data/projects", () => ({
  createProject: vi.fn(),
  updateProject: vi.fn(),
  updateProjectStatus: vi.fn(),
  updateProjectTarget: vi.fn(),
  deleteProject: vi.fn(),
}));
vi.mock("@/lib/data/extra-work", () => ({
  createExtraWorkCase: vi.fn(),
  updateExtraWorkCaseStatus: vi.fn(),
  updateExtraWorkCase: vi.fn(),
  updateExtraWorkCaseLocation: vi.fn(),
  deleteExtraWorkCase: vi.fn(),
  getExtraWorkCaseHours: vi.fn(),
  getExtraWorkLocationOptions: vi.fn(),
}));
vi.mock("@/lib/realtime", () => ({ notifyChange: vi.fn() }));

import { createProject, deleteProject } from "@/lib/data/projects";
import { updateExtraWorkCaseLocation, getExtraWorkLocationOptions } from "@/lib/data/extra-work";
import { notifyChange } from "@/lib/realtime";
import {
  createProjectAction,
  deleteProjectAction,
  updateExtraWorkCaseLocationAction,
  getExtraWorkLocationOptionsAction,
} from "./actions";

function formDataWith(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

describe("createProjectAction", () => {
  beforeEach(() => {
    vi.mocked(notifyChange).mockClear();
  });

  it("does not notify when validation fails", async () => {
    const result = await createProjectAction(formDataWith({ name: "" }));
    expect(result.error).toBeTruthy();
    expect(notifyChange).not.toHaveBeenCalled();
  });

  it("does not notify when createProject throws", async () => {
    vi.mocked(createProject).mockRejectedValueOnce(new Error("Adresse er påkrævet"));
    const result = await createProjectAction(formDataWith({ name: "Test", address: "Vejen 1" }));
    expect(result.error).toBe("Adresse er påkrævet");
    expect(notifyChange).not.toHaveBeenCalled();
  });

  it("notifies once createProject succeeds", async () => {
    vi.mocked(createProject).mockResolvedValueOnce({ id: 1, name: "Test", username: "" } as never);
    const result = await createProjectAction(formDataWith({ name: "Test", address: "Vejen 1" }));
    expect(result.error).toBeUndefined();
    expect(notifyChange).toHaveBeenCalledTimes(1);
  });
});

describe("deleteProjectAction", () => {
  beforeEach(() => {
    vi.mocked(notifyChange).mockClear();
  });

  it("does not notify when deleteProject throws", async () => {
    vi.mocked(deleteProject).mockRejectedValueOnce(new Error("Projektet har underliggende blokke - slet dem først"));
    const result = await deleteProjectAction(1);
    expect(result?.error).toBe("Projektet har underliggende blokke - slet dem først");
    expect(notifyChange).not.toHaveBeenCalled();
  });

  it("notifies before redirecting once deleteProject succeeds", async () => {
    vi.mocked(deleteProject).mockResolvedValueOnce(undefined);
    await deleteProjectAction(1);
    expect(notifyChange).toHaveBeenCalledTimes(1);
  });
});

describe("updateExtraWorkCaseLocationAction", () => {
  beforeEach(() => {
    vi.mocked(notifyChange).mockClear();
    vi.mocked(updateExtraWorkCaseLocation).mockReset();
  });

  function locationFormData(newProjectId: string, tagProjectIds: string[] = []): FormData {
    const fd = new FormData();
    fd.set("newProjectId", newProjectId);
    for (const id of tagProjectIds) fd.append("tagProjectIds", id);
    return fd;
  }

  it("does not notify when validation fails", async () => {
    const result = await updateExtraWorkCaseLocationAction(1, 10, new FormData());
    expect(result.error).toBeTruthy();
    expect(notifyChange).not.toHaveBeenCalled();
  });

  it("does not notify when updateExtraWorkCaseLocation throws", async () => {
    vi.mocked(updateExtraWorkCaseLocation).mockRejectedValueOnce(new Error("Projekt findes ikke"));
    const result = await updateExtraWorkCaseLocationAction(1, 10, locationFormData("20"));
    expect(result.error).toBe("Projekt findes ikke");
    expect(notifyChange).not.toHaveBeenCalled();
  });

  it("parses tagProjectIds and notifies once updateExtraWorkCaseLocation succeeds", async () => {
    vi.mocked(updateExtraWorkCaseLocation).mockResolvedValueOnce({ id: 1, projectId: 20 } as never);
    const result = await updateExtraWorkCaseLocationAction(1, 10, locationFormData("20", ["30"]));
    expect(result.error).toBeUndefined();
    expect(updateExtraWorkCaseLocation).toHaveBeenCalledWith(expect.anything(), 1, 20, [30]);
    expect(notifyChange).toHaveBeenCalledTimes(1);
  });
});

describe("getExtraWorkLocationOptionsAction", () => {
  beforeEach(() => {
    vi.mocked(getExtraWorkLocationOptions).mockReset();
  });

  it("returns the options for the given project id", async () => {
    vi.mocked(getExtraWorkLocationOptions).mockResolvedValueOnce({ topId: 20, topName: "Etape", bloks: [] });
    const result = await getExtraWorkLocationOptionsAction(20);
    expect(result).toEqual({ topId: 20, topName: "Etape", bloks: [] });
    expect(getExtraWorkLocationOptions).toHaveBeenCalledWith(expect.anything(), 20);
  });

  it("returns a Danish error instead of throwing", async () => {
    vi.mocked(getExtraWorkLocationOptions).mockRejectedValueOnce(new Error("Projekt findes ikke"));
    const result = await getExtraWorkLocationOptionsAction(20);
    expect(result).toEqual({ error: "Projekt findes ikke" });
  });
});
