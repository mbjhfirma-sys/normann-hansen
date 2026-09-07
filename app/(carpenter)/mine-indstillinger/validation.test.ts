import { describe, it, expect } from "vitest";
import { parsePhoneInput } from "./validation";

function formDataFrom(phone: string): FormData {
  const fd = new FormData();
  fd.set("phone", phone);
  return fd;
}

describe("parsePhoneInput", () => {
  it("accepts a plain 8-digit Danish number", () => {
    expect(parsePhoneInput(formDataFrom("20304050")).success).toBe(true);
  });

  it("accepts a spaced number with the +45 prefix", () => {
    expect(parsePhoneInput(formDataFrom("+45 20 30 40 50")).success).toBe(true);
  });

  it("accepts an empty value (clears the number)", () => {
    const result = parsePhoneInput(formDataFrom(""));
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toBe("");
  });

  it("rejects too few or too many digits", () => {
    expect(parsePhoneInput(formDataFrom("2030")).success).toBe(false);
    expect(parsePhoneInput(formDataFrom("2030405060")).success).toBe(false);
  });

  it("rejects letters", () => {
    expect(parsePhoneInput(formDataFrom("call-me-maybe")).success).toBe(false);
  });
});
