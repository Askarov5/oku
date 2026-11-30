import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  esbuild: {
    jsx: "automatic",
  },
  test: {
    environment: "node",
    exclude: ["**/node_modules/**", "**/dist/**", "src/e2e/**"],
    coverage: {
      provider: "v8",
      all: true,
      allowExternal: true,
      reporter: ["text", "html"],
      // allowExternal matches absolute paths, so these globs cannot start at src/.
      include: [
        "**/apps/web/src/**/*.{ts,tsx}",
        "**/packages/ui/src/**/*.{ts,tsx}",
      ],
      exclude: [
        "**/*.test.{ts,tsx}",
        "**/apps/web/src/e2e/**",
        "**/*.d.ts",
      ],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
