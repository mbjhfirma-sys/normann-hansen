import { describe, it, expect } from "vitest";
import { parseCreateProjectInput, parseUpdateProjectTargetInput } from "./validation";

function formDataFrom(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(values)) fd.set(key, value);
  return fd;
}

describe("parseCreateProjectInput", () => {
  it("accepts valid input", () => {
    const result = parseCreateProjectInput(formDataFrom({ name: "Nyt tag", address: "Strandvej 42" }));
    expect(result.success).toBe(true);
  });

  it("rejects a missing name", () => {
    const result = parseCreateProjectInput(formDataFrom({ address: "Strandvej 42" }));
    expect(result.success).toBe(false);
  });

  it("rejects a missing address", () => {
    const result = parseCreateProjectInput(formDataFrom({ name: "Nyt tag" }));
    expect(result.success).toBe(false);
  });

  it("allows a missing address for a phase (it inherits the parent's)", () => {
    const result = parseCreateProjectInput(formDataFrom({ name: "Etape 1", parentProjectId: "1" }));
    expect(result.success).toBe(true);
  });
});

describe("parseUpdateProjectTargetInput", () => {
  it("accepts a whole-hours target", () => {
    const result = parseUpdateProjectTargetInput(formDataFrom({ targetHours: "200" }));
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.targetHours).toBe(200);
  });

  it("accepts a fractional-hours target", () => {
    const result = parseUpdateProjectTargetInput(formDataFrom({ targetHours: "199.5" }));
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.targetHours).toBe(199.5);
  });

  it("treats an empty value as clearing the target (null)", () => {
    const result = parseUpdateProjectTargetInput(formDataFrom({ targetHours: "" }));
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.targetHours).toBeNull();
  });

  it("rejects a negative target", () => {
    const result = parseUpdateProjectTargetInput(formDataFrom({ targetHours: "-5" }));
    expect(result.success).toBe(false);
  });

  it("rejects a zero target (use an empty value to clear the target instead; 0 would divide by zero downstream)", () => {
    const result = parseUpdateProjectTargetInput(formDataFrom({ targetHours: "0" }));
    expect(result.success).toBe(false);
  });

  it("rejects a non-numeric target", () => {
    const result = parseUpdateProjectTargetInput(formDataFrom({ targetHours: "abc" }));
    expect(result.success).toBe(false);
  });
});
