import { defineConfig, devices } from "@playwright/test";

// Far from 4321, 4322...: "pnpm dev" takes the next free port, and the tests
// must read the built site.
const url = "http://localhost:4400";

export default defineConfig({
  testDir: "tests",
  forbidOnly: Boolean(process.env["CI"]),
  reporter: "list",
  use: { ...devices["Desktop Chrome"], baseURL: url },
  webServer: {
    // Without --ignore-lock, Astro detaches the server when it detects an AI
    // agent in the terminal, and Playwright can no longer stop it.
    command: "pnpm exec astro preview --port 4400 --ignore-lock",
    url,
  },
});
