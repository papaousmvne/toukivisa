import { expect, test, type Page } from "@playwright/test";

const SHEET = "/pays/royaume-uni";
const UNVERIFIED = "/pays/maroc";

const officialButton = (page: Page) =>
  page.getByRole("link", { name: /Ouvrir le site officiel/ });

/** The events that the page sends from now on. */
function eventsOf(page: Page): unknown[] {
  const events: unknown[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/api/events")) {
      events.push(request.postDataJSON());
    }
  });
  return events;
}

const visit = { countryCode: "GB", event: "visit" };
const click = { countryCode: "GB", event: "outbound_click" };

// Official sites are not opened for real.
test.beforeEach(({ context }) =>
  context.route(/^https:/, (route) => route.fulfill({ body: "" })),
);

test("the worker receives a visit", async ({ page }) => {
  const response = page.waitForResponse("/api/events");
  await page.goto(SHEET);

  expect((await response).status()).toBe(204);
});

test("a visit is counted once, even after a reload or a way back", async ({
  page,
}) => {
  const events = eventsOf(page);
  await page.goto(SHEET);
  await page.reload();
  await page.getByRole("link", { name: "Signaler une erreur" }).click();
  await page.goBack();
  await expect(officialButton(page)).toBeVisible();
  expect(events).toEqual([visit]);

  await page.goto(UNVERIFIED);
  await expect
    .poll(() => events)
    .toEqual([visit, { countryCode: "MA", event: "visit" }]);
});

test("clicks to official sites count for one", async ({ page, context }) => {
  const events = eventsOf(page);
  await page.goto(SHEET);

  for (const link of [
    officialButton(page),
    page.getByRole("link", { name: /GOV\.UK/ }).first(),
  ]) {
    const opening = context.waitForEvent("page");
    await link.click();
    await opening;
  }

  await expect.poll(() => events).toEqual([visit, click]);
});

test("a middle click counts, a right click does not", async ({ page }) => {
  const events = eventsOf(page);
  await page.goto(SHEET);
  await officialButton(page).click({ button: "right" });
  expect(events).toEqual([visit]);

  await officialButton(page).click({ button: "middle" });
  await expect.poll(() => events).toEqual([visit, click]);
});

test("a link to Wikipedia is not an official site", async ({
  page,
  context,
}) => {
  const events = eventsOf(page);
  await page.goto(UNVERIFIED);
  const opening = context.waitForEvent("page");
  await page
    .getByRole("link", { name: /Wikipédia/ })
    .first()
    .click();
  await opening;

  expect(events).toEqual([{ countryCode: "MA", event: "visit" }]);
});

test("a failure changes nothing for the visitor", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("/api/events", (route) => route.abort());
  await page.goto(SHEET);
  const opening = context.waitForEvent("page");
  await officialButton(page).click();
  const site = await opening;

  await expect(site).toHaveURL(/^https:/);
  expect(errors).toEqual([]);
});

test("a page prepared in advance counts once it is shown", async ({ page }) => {
  const events = eventsOf(page);
  await page.addInitScript(() => {
    Object.defineProperty(document, "prerendering", {
      value: true,
      configurable: true,
    });
  });
  await page.goto(SHEET, { waitUntil: "networkidle" });
  expect(events).toEqual([]);

  await page.evaluate(() => {
    Object.defineProperty(document, "prerendering", { value: false });
    document.dispatchEvent(new Event("prerenderingchange"));
  });
  await expect.poll(() => events).toEqual([visit]);
});
