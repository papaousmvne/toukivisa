import { expect, test, type Page } from "@playwright/test";
import gb from "../data/countries/gb.json" with { type: "json" };
import reference from "../data/reference.json" with { type: "json" };
import {
  brokenWords,
  dayAfter,
  enlargeText,
  PHONE,
  scriptSize,
  sidewaysOverflow,
} from "./helpers";

const rowOf = (page: Page, slug: string) =>
  page.locator(`li:has(a[href="/pays/${slug}"])`);

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: PHONE });

  test("every country has a row that opens its page", async ({ page }) => {
    await page.goto("/");
    const links = page.locator('a[href^="/pays/"]');
    const hrefs = await links.evaluateAll((all) =>
      all.map((link) => link.getAttribute("href")),
    );
    const slugs = Object.values(reference).map(({ slug }) => slug);

    expect(hrefs.toSorted()).toEqual(
      slugs.map((slug) => `/pays/${slug}`).toSorted(),
    );
    await links.first().click();
    await expect(page).toHaveURL(/\/pays\/afghanistan$/);
  });

  test("a row gives the level, the rule and the status", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("link", {
        name: /^Maroc Sans visa.* Facile Non vérifié$/,
      }),
    ).toBeVisible();
  });

  test("the list credits Wikipedia", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("link", { name: /Wikipédia/ })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "CC BY-SA 4.0" }),
    ).toBeVisible();
  });
});

test("only the sheet that became too old is downgraded", async ({ page }) => {
  // Fixed dates: the test must not depend on the sheets that will be added.
  const dates = ["2025-01-01"];
  await page.clock.setFixedTime(dayAfter("2026-01-01", 0));
  await page.route("/", async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    const body = html.replace(
      /data-verified-on="[^"]*"/g,
      () => `data-verified-on="${dates.shift() ?? "2026-01-01"}"`,
    );
    await route.fulfill({ response, body });
  });
  await page.goto("/");
  const sheets = page.locator("[data-verified-on]");
  test.skip((await sheets.count()) < 2, "Built after the sheets became old");

  const old = sheets.first();
  const recent = sheets.last();
  await expect(old.locator('[data-when="outdated"]')).toBeVisible();
  await expect(old.locator('[data-when="fresh"]')).toBeHidden();
  await expect(recent.locator('[data-when="outdated"]')).toBeHidden();
  await expect(recent.locator('[data-when="fresh"]')).toBeVisible();
});

test("no row is verified after 91 days", async ({ page }) => {
  await page.clock.setFixedTime(dayAfter(gb.verifiedOn, 91));
  await page.goto("/");

  await expect(
    rowOf(page, "royaume-uni").getByText("À confirmer").filter({
      visible: true,
    }),
  ).toHaveCount(1);
});

test("the home page ships less than 40 KB of script", async ({ page }) => {
  expect(await scriptSize(page, "/")).toBeLessThan(40_000);
});

// The narrowest phone leaves some room for fonts drawn wider elsewhere.
for (const [size, width] of [
  ["normal", 360],
  ["large", 360],
  ["normal", 320],
  ["large", 320],
] as const) {
  test(`${size} text is neither cut nor covered at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ ...PHONE, width });
    await page.goto("/");
    if (size === "large") await enlargeText(page);
    await page.evaluate(() => document.fonts.ready);
    const problems = await page
      .locator('a[href^="/pays/"]')
      .evaluateAll((links) =>
        links
          .filter((link) => {
            const texts = [...link.querySelectorAll("p")]
              .filter((text) => !text.hidden)
              .map((text) => text.getBoundingClientRect());
            const overlaps = texts.some((a, i) =>
              texts
                .slice(i + 1)
                .some(
                  (b) =>
                    a.left < b.right &&
                    b.left < a.right &&
                    a.top < b.bottom &&
                    b.top < a.bottom,
                ),
            );
            const { height } = link.getBoundingClientRect();
            const isCut = link.scrollWidth > link.clientWidth;
            return overlaps || isCut || height < 60;
          })
          .map((link) => link.getAttribute("href")),
      );

    expect(problems).toEqual([]);
    expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
  });
}

for (const size of ["normal", "large"] as const) {
  test(`the title cuts no word on a phone, in ${size} text`, async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await page.goto("/");
    if (size === "large") await enlargeText(page);
    await page.evaluate(() => document.fonts.ready);
    const title = page.getByRole("heading", { level: 1 });

    expect(await brokenWords(title)).toEqual([]);
  });
}
