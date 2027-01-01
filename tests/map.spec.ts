import { gzipSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";
import {
  accessibilityViolations,
  DESKTOP,
  enlargeText,
  PHONE,
  rowsOf,
  sidewaysOverflow,
} from "./helpers";

const TABLET = { width: 768, height: 1024 };

const mapOf = (page: Page) => page.getByRole("figure");
const nameOf = (page: Page) =>
  mapOf(page).locator("text").filter({ hasText: "Sénégal" });

/** Symbols shown but cut by the edge of the map. */
const cutSymbols = (page: Page) =>
  mapOf(page)
    .locator("use")
    .evaluateAll((symbols) => {
      const frame = symbols[0]?.closest(".overflow-hidden");
      const edge = frame?.getBoundingClientRect();
      if (!edge) return ["no map"];
      return symbols
        .filter((symbol) => symbol.getClientRects().length > 0)
        .map((symbol) => symbol.getBoundingClientRect())
        .filter(
          (box) =>
            box.left < edge.left ||
            box.right > edge.right ||
            box.top < edge.top ||
            box.bottom > edge.bottom,
        )
        .map((box) => `${box.left},${box.top}`);
    });

test("the home page stays light", async ({ request }) => {
  const html = await (await request.get("/")).body();

  expect(gzipSync(html).length).toBeLessThan(45_000);
});

for (const viewport of [PHONE, TABLET, DESKTOP]) {
  test.describe(`at ${viewport.width} px`, () => {
    test.use({ viewport });

    for (const colorScheme of ["light", "dark"] as const) {
      test(`the map has the colors of the levels, in ${colorScheme}`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme });
        await page.goto("/");

        for (const [level, name] of [
          ["easy", "Facile"],
          ["simple", "Simple"],
          ["needs_preparation", "À préparer"],
          ["difficult", "Difficile"],
        ] as const) {
          const color = await page
            .locator("label")
            .filter({ hasText: name })
            .evaluate((label) => getComputedStyle(label).color);
          await expect(
            mapOf(page).locator(`[data-map-level="${level}"]`),
          ).toHaveCSS("fill", color);
        }
        expect(await accessibilityViolations(page)).toEqual([]);
      });
    }

    for (const size of ["normal", "large"] as const) {
      test(`nothing is cut on the map, in ${size} text`, async ({ page }) => {
        await page.goto("/");
        if (size === "large") await enlargeText(page);
        await nameOf(page).scrollIntoViewIfNeeded();

        await expect(nameOf(page)).toBeInViewport({ ratio: 1 });
        expect(await cutSymbols(page)).toEqual([]);
        expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      });
    }
  });
}

test("a search replaces the map on a phone", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/");
  await expect(mapOf(page)).toBeVisible();
  await page.getByRole("searchbox").fill("maroc");
  await expect(mapOf(page)).toBeHidden();
  await page.getByRole("searchbox").fill("");
  await expect(mapOf(page)).toBeVisible();
});

test("a search keeps the legend where the map stays", async ({ page }) => {
  const legend = page.getByRole("group", { name: "Niveau" });
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  await page.getByRole("searchbox").fill("maroc");
  await expect(rowsOf(page)).toHaveCount(1);
  await expect(mapOf(page)).toBeVisible();
  await expect(legend).toBeVisible();

  await page.setViewportSize(PHONE);
  await expect(mapOf(page)).toBeHidden();
  await expect(legend).toBeHidden();
});

test("the map stays beside the list on a computer", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/?q=a");
  await rowsOf(page).last().scrollIntoViewIfNeeded();

  await expect(mapOf(page)).toBeInViewport({ ratio: 1 });
  const row = await rowsOf(page).last().boundingBox();
  const map = await mapOf(page).boundingBox();
  expect((row?.x ?? 0) + (row?.width ?? 0)).toBeLessThanOrEqual(map?.x ?? 0);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the map is in the page", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("img", { name: /^Carte du monde/ }),
    ).toBeVisible();
    await expect(
      mapOf(page).getByText("Sahara occidental : statut contesté."),
    ).toBeVisible();
  });
});
