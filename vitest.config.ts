import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    server: { deps: { inline: [/next-auth/, /@auth\/core/] } },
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
