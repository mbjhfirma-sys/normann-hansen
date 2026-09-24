// @vitest-environment node
import { describe, it, expect } from "vitest";
import { NextRequest } from "next/server";
import { handlers } from "./auth";

describe("auth host trust", () => {
  it("does not reject requests as an untrusted host outside development", async () => {
    // Vitest runs with NODE_ENV=test, the same as a real production deploy in
    // that it is not "development" - so this reproduces what real users hit.
    const request = new NextRequest("http://localhost:3000/api/auth/session");
    const response = await handlers.GET(request);
    const body = await response.json();

    expect(response.status).not.toBe(500);
    expect(body?.message).not.toBe(
      "There was a problem with the server configuration. Check the server logs for more information."
    );
  });
});
