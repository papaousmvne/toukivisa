import { gzipSync } from "node:zlib";
import { expect, test, type Page } from "@playwright/test";
import {
  accessibilityViolations,
  DESKTOP,
  edgesOf,
  enlargeText,
  PHONE,
  rowsOf,
  senegalOf,
  sidewaysOverflow,
  tabTo,
} from "./helpers";

const TABLET = { width: 768, height: 1024 };

const mapOf = (page: Page) => page.getByRole("figure");

const barOf = (page: Page) => page.locator('[data-list="bar"]');
const panelOf = (page: Page) =>
  page.getByRole("region", { name: "Liste des pays" });
const mapButton = (page: Page) => page.getByRole("button", { name: "Carte" });

test("the silhouettes reuse the outlines of the map", async ({ page }) => {
  await page.goto("/");
  const broken = await rowsOf(page)
    .locator("svg[viewBox] use[href^='#map-']")
    .evaluateAll((uses) =>
      uses
        .map((use) => use.getAttribute("href") ?? "")
        .filter((href) => !document.querySelector(`figure path${href}`)),
    );

  expect(broken).toEqual([]);
  await expect(
    rowsOf(page).filter({ hasText: "Algérie" }).locator("use"),
  ).toHaveAttribute("href", "#map-DZ");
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
          ).toHaveCSS("color", color);
        }
        expect(await accessibilityViolations(page)).toEqual([]);
      });
    }

    for (const size of ["normal", "large"] as const) {
      test(`Senegal is in sight, in ${size} text`, async ({ page }) => {
        await page.goto("/");
        if (size === "large") await enlargeText(page);

        await expect(senegalOf(page)).toBeInViewport({ ratio: 1 });
        expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      });
    }
  });
}

for (const viewport of [PHONE, TABLET]) {
  test.describe(`the panel at ${viewport.width} px`, () => {
    test.use({ viewport });

    test("the map is free between the bar and the list", async ({ page }) => {
      await page.goto("/");
      const name = await edgesOf(senegalOf(page));

      expect(name.top).toBeGreaterThan((await edgesOf(barOf(page))).bottom);
      expect(name.bottom).toBeLessThan((await edgesOf(panelOf(page))).top);
      await expect(page.getByRole("heading", { level: 1 })).toBeInViewport();
      await expect(mapButton(page)).toBeHidden();
    });

    test("the list scrolls over the map, and a button goes back", async ({
      page,
    }) => {
      await page.goto("/");
      // Over the map, the wheel zooms.
      await page.mouse.move(100, viewport.height - 40);
      await page.mouse.wheel(0, 1500);
      await expect(mapButton(page)).toBeVisible();
      await mapButton(page).click();

      await expect(mapButton(page)).toBeHidden();
      await expect(mapOf(page)).toBeFocused();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    });

    test("a search shows its results right under the field", async ({
      page,
    }) => {
      await page.goto("/");
      await page.getByRole("searchbox").fill("maroc");
      await expect(mapButton(page)).toBeVisible();

      await expect(rowsOf(page)).toBeInViewport({ ratio: 1 });
      await expect(page.getByRole("searchbox")).toBeInViewport({ ratio: 1 });

      await page.getByRole("searchbox").fill("");
      await expect(mapButton(page)).toBeHidden();
    });

    test("a link to a search shows its results", async ({ page }) => {
      await page.goto("/?q=maroc");
      await expect(rowsOf(page)).toBeInViewport({ ratio: 1 });

      // Coming back to a place in the list does not move it.
      await page.goto("/?q=a");
      await page.mouse.wheel(0, 1500);
      await expect
        .poll(() => page.evaluate(() => window.scrollY))
        .toBeGreaterThan(1400);
      const before = await page.evaluate(() => window.scrollY);
      await page.reload();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(before);
    });
  });
}

for (const viewport of [PHONE, TABLET, { width: 1100, height: 800 }]) {
  test(`the bar never covers a focused country at ${viewport.width} px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const links = rowsOf(page).getByRole("link");
    await links.nth(40).focus();
    for (let presses = 0; presses < 12; presses++) {
      await page.keyboard.press("Shift+Tab");
    }
    await expect(links.nth(28)).toBeFocused();

    const bar = await edgesOf(barOf(page));
    expect((await edgesOf(links.nth(28))).top).toBeGreaterThanOrEqual(
      bar.bottom,
    );
  });
}

for (const viewport of [PHONE, DESKTOP]) {
  test(`a level chosen far down shows its first country at ${viewport.width} px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await rowsOf(page).nth(150).scrollIntoViewIfNeeded();
    await page.locator("label").filter({ hasText: "Facile" }).click();

    await expect(rowsOf(page).first()).toBeInViewport({ ratio: 1 });
  });
}

test("the bar over the list does not move the hidden map", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/?q=a");
  await expect(mapButton(page)).toBeVisible();
  const before = await page.evaluate(() => window.scrollY);
  // Between the field and the edge of the screen.
  await page.mouse.move(4, 40);
  await page.mouse.wheel(0, 300);

  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(before + 200);
});

test("the chosen level is in sight on a phone", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/?niveau=difficile");

  await expect(
    page.locator("label").filter({ hasText: "Difficile" }),
  ).toBeInViewport({ ratio: 1 });
});

test("turning a tablet shows the map again", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 1024 });
  await page.goto("/");
  await page.setViewportSize({ width: 1024, height: 1366 });

  await expect(mapOf(page)).toBeInViewport();
  await expect(mapButton(page)).toBeHidden();
});

test("the keyboard goes from the field to the countries", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("searchbox").focus();
  await page.keyboard.type("cap");
  await expect(rowsOf(page).first()).toContainText("Cap-Vert");

  await tabTo(rowsOf(page).first().getByRole("link"));
});

test("the map stays beside the list on a computer", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/?q=a");
  await rowsOf(page).last().scrollIntoViewIfNeeded();

  await expect(mapOf(page)).toBeInViewport({ ratio: 1 });
  const row = await edgesOf(rowsOf(page).last());
  const map = await edgesOf(mapOf(page));
  expect(row.right).toBeLessThanOrEqual(map.left);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the map is in the page", async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto("/");
    expect((await edgesOf(senegalOf(page))).top).toBeGreaterThan(
      (await edgesOf(barOf(page))).bottom,
    );
    expect(await rowsOf(page).count()).toBeGreaterThan(190);

    await expect(
      page.getByRole("img", { name: /^Carte du monde/ }),
    ).toBeVisible();
    await expect(
      mapOf(page).getByText("Sahara occidental : statut contesté."),
    ).toBeVisible();
  });
});
