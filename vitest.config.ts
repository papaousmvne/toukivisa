import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Browser tests are in tests/ and run with Playwright.
    include: ["*.test.ts", "{src,scripts}/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/domain/**/*.ts"],
      reporter: ["text"],
      thresholds: { statements: 95, branches: 95, functions: 95, lines: 95 },
    },
  },
});
