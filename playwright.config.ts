import { defineConfig, devices } from "@playwright/test";

// Far from 4321, 4322...: "pnpm dev" takes the next free port, and the tests
// must read the built site.
const url = "http://localhost:4400";
const state = ".wrangler/test-state";

export default defineConfig({
  testDir: "tests",
  forbidOnly: Boolean(process.env["CI"]),
  reporter: "list",
  use: { ...devices["Desktop Chrome"], baseURL: url },
  // The local version of Cloudflare: same headers, addresses and 404 page.
  // Not through "pnpm exec": Playwright kills the process group of the server,
  // and pnpm would start it in another one.
  // The database starts empty. The Turnstile key is the public one for tests.
  webServer: {
    command: [
      `rm -rf ${state}`,
      `wrangler d1 migrations apply toukivisa --local --persist-to ${state}`,
      `wrangler dev --port 4400 --persist-to ${state} --var TURNSTILE_SECRET_KEY:1x0000000000000000000000000000000AA`,
    ].join(" && "),
    url,
  },
});
