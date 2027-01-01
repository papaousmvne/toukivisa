import { expect, test } from "@playwright/test";

// The worker runs with a local database and the test key of Turnstile that
// accepts everything. The refusals are in src/worker/index.test.ts.
const REPORT = {
  countryCode: "GB",
  message: "Test : le prix a changé.",
  turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
};

test("a report is saved in the database", async ({ request }) => {
  const response = await request.post("/api/reports", { data: REPORT });

  expect(response.status()).toBe(201);
  expect(response.headers()["cache-control"]).toBe("no-store");
});

test("a wrong report is refused", async ({ request }) => {
  const response = await request.post("/api/reports", {
    data: { ...REPORT, countryCode: "ZZ" },
  });

  expect(response.status()).toBe(400);
  expect(response.headers()["content-type"]).toBe("application/problem+json");
});

test("an unknown address of the API is not a page", async ({ request }) => {
  const response = await request.get("/api/unknown");

  expect(response.status()).toBe(404);
  expect(await response.json()).toMatchObject({ status: 404 });
});

test("the nightly task runs", async ({ request }) => {
  const response = await request.get("/cdn-cgi/local/scheduled?format=json");

  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ outcome: "ok" });
});
