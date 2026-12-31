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
    // Playwright stops the server by killing its process group. The server must
    // stay in that group, or the command never ends:
    // - "pnpm exec" would start it in another group;
    // - without --ignore-lock, Astro detaches it when it detects an AI agent.
    command: "astro preview --port 4400 --ignore-lock",
    url,
  },
});
