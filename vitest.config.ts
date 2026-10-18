import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    server: { deps: { inline: [/next-auth/, /@auth\/core/] } },
    // Tests hit the real remote Neon dev DB over HTTP (see CLAUDE.md) - round-trip
    // latency is observed to spike well past vitest's 5s/10s defaults under load.
    // When a test is killed for exceeding the timeout, its own cleanup (afterEach,
    // or a try/finally inside the test) never runs, which orphans rows in that
    // real database rather than just failing the test - so these need enough
    // headroom to let legitimate-but-slow DB round trips finish and clean up
    // after themselves, not just to make the test "pass".
    testTimeout: 20000,
    hookTimeout: 20000,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
      // next-auth's lib/env.js imports the extensionless "next/server" specifier,
      // which only next's own webpack/turbopack loader resolves - Vite's resolver
      // needs the real file.
      "next/server": path.resolve(__dirname, "node_modules/next/server.js"),
    },
  },
});
