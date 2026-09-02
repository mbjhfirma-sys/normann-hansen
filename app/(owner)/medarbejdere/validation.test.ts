import { describe, it, expect } from "vitest";
import { parseCreateCarpenterInput } from "./validation";

function formDataFrom(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(values)) fd.set(key, value);
  return fd;
}

describe("parseCreateCarpenterInput", () => {
  it("accepts valid input", () => {
    const result = parseCreateCarpenterInput(
      formDataFrom({ name: "Mads Jensen", email: "mads@example.com", password: "startpass" })
    );
    expect(result.success).toBe(true);
  });

  it("rejects a missing name", () => {
    const result = parseCreateCarpenterInput(formDataFrom({ email: "mads@example.com", password: "startpass" }));
    expect(result.success).toBe(false);
  });

  it("rejects an invalid email", () => {
    const result = parseCreateCarpenterInput(formDataFrom({ name: "Mads", email: "not-an-email", password: "startpass" }));
    expect(result.success).toBe(false);
  });

  it("rejects a too-short password", () => {
    const result = parseCreateCarpenterInput(formDataFrom({ name: "Mads", email: "mads@example.com", password: "abc" }));
    expect(result.success).toBe(false);
  });
});
