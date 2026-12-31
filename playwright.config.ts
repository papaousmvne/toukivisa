import { defineConfig, devices } from "@playwright/test";

// Far from 4321, 4322...: "pnpm dev" takes the next free port, and the tests
// must read the built site.
const url = "http://localhost:4400";

export default defineConfig({
  testDir: "tests",
  forbidOnly: Boolean(process.env["CI"]),
  reporter: "list",
  use: { ...devices["Desktop Chrome"], baseURL: url },
  // The local version of Cloudflare: same headers, addresses and 404 page.
  // Not through "pnpm exec": Playwright kills the process group of the server,
  // and pnpm would start it in another one.
  webServer: {
    command: "wrangler dev --port 4400",
    url,
    env: { WRANGLER_SEND_METRICS: "false" },
  },
});
