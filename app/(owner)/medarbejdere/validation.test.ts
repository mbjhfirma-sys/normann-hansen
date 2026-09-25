import { describe, it, expect } from "vitest";
import { parseCreateCarpenterInput, parseResetPasswordInput, parseUpdateUsernameInput } from "./validation";

function formDataFrom(values: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(values)) fd.set(key, value);
  return fd;
}

describe("parseCreateCarpenterInput", () => {
  it("accepts valid input", () => {
    const result = parseCreateCarpenterInput(formDataFrom({ name: "Mads Jensen", username: "mads", password: "startpass" }));
    expect(result.success).toBe(true);
  });

  it("normalizes the username to lowercase and trimmed", () => {
    const result = parseCreateCarpenterInput(formDataFrom({ name: "Mads", username: "  Mads  ", password: "startpass" }));
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.username).toBe("mads");
  });

  it("rejects a missing name", () => {
    const result = parseCreateCarpenterInput(formDataFrom({ username: "mads", password: "startpass" }));
    expect(result.success).toBe(false);
  });

  it("rejects a too-short username", () => {
    const result = parseCreateCarpenterInput(formDataFrom({ name: "Mads", username: "ab", password: "startpass" }));
    expect(result.success).toBe(false);
  });

  it("rejects a username with invalid characters", () => {
    const result = parseCreateCarpenterInput(formDataFrom({ name: "Mads", username: "mads jensen!", password: "startpass" }));
    expect(result.success).toBe(false);
  });

  it("rejects a too-short password", () => {
    const result = parseCreateCarpenterInput(formDataFrom({ name: "Mads", username: "mads", password: "abc" }));
    expect(result.success).toBe(false);
  });
});

describe("parseResetPasswordInput", () => {
  it("accepts matching passwords", () => {
    const result = parseResetPasswordInput(formDataFrom({ newPassword: "new-password-1", confirmPassword: "new-password-1" }));
    expect(result.success).toBe(true);
  });

  it("rejects mismatched passwords", () => {
    const result = parseResetPasswordInput(formDataFrom({ newPassword: "new-password-1", confirmPassword: "different" }));
    expect(result.success).toBe(false);
  });

  it("rejects a too-short password", () => {
    const result = parseResetPasswordInput(formDataFrom({ newPassword: "abc", confirmPassword: "abc" }));
    expect(result.success).toBe(false);
  });
});

describe("parseUpdateUsernameInput", () => {
  it("accepts a valid username, normalized to lowercase and trimmed", () => {
    const result = parseUpdateUsernameInput(formDataFrom({ username: "  Mads  " }));
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.username).toBe("mads");
  });

  it("rejects a too-short username", () => {
    const result = parseUpdateUsernameInput(formDataFrom({ username: "ab" }));
    expect(result.success).toBe(false);
  });

  it("rejects a username with invalid characters", () => {
    const result = parseUpdateUsernameInput(formDataFrom({ username: "mads jensen!" }));
    expect(result.success).toBe(false);
  });
});
