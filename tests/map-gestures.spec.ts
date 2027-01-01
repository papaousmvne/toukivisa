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

const previewOf = (page: Page) => page.locator('[data-list="preview"]');
const pinOf = (page: Page, code: string) =>
  page.locator(`[data-list="map-pins"] [data-code="${code}"]`);
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

/** The middle of the symbol or name of a country. */
async function middleOf(page: Page, code: string) {
  const { left, right, top, bottom } = await edgesOf(pinOf(page, code));
  return { x: (left + right) / 2, y: (top + bottom) / 2 };
}

async function press(page: Page, code: string) {
  const { x, y } = await middleOf(page, code);
  await page.mouse.click(x, y);
}

const mapWidth = (page: Page) =>
  page
    .locator('[data-list="map-layer"]')
    .evaluate((layer) => layer.getBoundingClientRect().width);

/** Waits for the end of a movement of the map. */
async function settled(page: Page) {
  const read = () =>
    page
      .locator('[data-list="map-layer"]')
      .evaluate((layer) => layer.getAttribute("style"));
  let before: string | null = "";
  await expect
    .poll(
      async () => {
        const now = await read();
        const isStill = now === before;
        before = now;
        return isStill;
      },
      { intervals: [350] },
    )
    .toBe(true);
}

/** Names and symbols that cover each other. */
const overlaps = (page: Page) =>
  page.locator('[data-list="map-pins"] > [data-code]').evaluateAll((pins) => {
    const boxes = pins
      .filter((pin) => pin.checkVisibility())
      .map((pin) => ({ pin, box: pin.getBoundingClientRect() }));
    return boxes.flatMap(({ pin, box: a }, index) =>
      boxes
        .slice(index + 1)
        .filter(
          ({ box: b }) =>
            a.left < b.right &&
            b.left < a.right &&
            a.top < b.bottom &&
            b.top < a.bottom,
        )
        .map((other) => `${pin.textContent} ${other.pin.textContent}`),
    );
  });

for (const viewport of [PHONE, DESKTOP]) {
  test.describe(`at ${viewport.width} px`, () => {
    test.use({ viewport });

    test("the script does not move the map", async ({ page, browser }) => {
      const context = await browser.newContext({
        viewport,
        javaScriptEnabled: false,
      });
      const plain = await context.newPage();
      await plain.goto(test.info().project.use.baseURL ?? "");
      await page.goto("/");

      const before = await senegalOf(plain).boundingBox();
      const after = await senegalOf(page).boundingBox();
      expect(after?.x).toBeCloseTo(before?.x ?? 0, 0);
      expect(after?.y).toBeCloseTo(before?.y ?? 0, 0);
      await context.close();
    });

    test("the map follows the pointer", async ({ page }) => {
      await page.goto("/");
      const before = await middleOf(page, "DZ");
      await page.mouse.move(before.x, before.y);
      await page.mouse.down();
      await page.mouse.move(before.x + 40, before.y + 30, { steps: 5 });
      await page.mouse.up();

      await expect
        .poll(async () => Math.round((await middleOf(page, "DZ")).x - before.x))
        .toBe(40);
      expect(Math.round((await middleOf(page, "DZ")).y - before.y)).toBe(30);
      // It was a movement, not a choice.
      await expect(previewOf(page)).toBeHidden();
    });

    test("names appear as the map grows, and never overlap", async ({
      page,
    }) => {
      await page.goto("/");
      const names = page.locator('[data-list="map-pins"] [data-label]:visible');
      const before = await names.count();
      expect(await overlaps(page)).toEqual([]);
      const { x, y } = await middleOf(page, "DZ");
      await page.mouse.move(x, y);
      await page.mouse.wheel(0, -500);

      await expect.poll(() => names.count()).toBeGreaterThan(before);
      expect(await overlaps(page)).toEqual([]);
      // What is under the pointer stays there.
      expect(Math.abs((await middleOf(page, "DZ")).x - x)).toBeLessThan(2);
    });

    test("the buttons zoom with the keyboard, up to the world", async ({
      page,
    }) => {
      await page.goto("/");
      const start = await mapWidth(page);
      await page.getByRole("searchbox").focus();
      await tabTo(button(page, "Zoomer"));
      await page.keyboard.press("Enter");
      await expect.poll(() => mapWidth(page)).toBeCloseTo(start * 1.8, 0);

      await tabTo(button(page, "Dézoomer"));
      await page.keyboard.press("Enter");
      await expect.poll(() => mapWidth(page)).toBeCloseTo(start, 0);

      await tabTo(button(page, "Voir le monde entier"));
      await page.keyboard.press("Enter");
      await settled(page);
      const box = await page.locator("#map-AU").boundingBox();
      expect((box?.x ?? 9999) + (box?.width ?? 0)).toBeLessThan(
        viewport.width + 30,
      );
      expect(
        (await page.locator("#map-US").boundingBox())?.x ?? -999,
      ).toBeGreaterThan(-30);
    });

    test("a country shows its preview, which leads to its page", async ({
      page,
    }) => {
      await page.goto("/");
      await press(page, "DZ");

      const preview = page.getByRole("region", { name: "Algérie" });
      await expect(preview).toBeInViewport({ ratio: 1 });
      await expect(preview).toBeFocused();
      await expect(preview).toContainText("Difficile");
      await expect(pinOf(page, "DZ")).toHaveAttribute("data-label");
      await settled(page);
      // The country is not behind its preview.
      const box = await preview.boundingBox();
      const pin = await middleOf(page, "DZ");
      expect(pin.y).toBeLessThan(box?.y ?? 0);

      await preview.getByRole("link", { name: "Voir les conditions" }).click();
      await expect(page).toHaveURL("/pays/algerie");
    });

    test("the preview closes in four ways", async ({ page }) => {
      await page.goto("/");
      for (const close of [
        () => page.keyboard.press("Escape"),
        () => button(page, "Fermer l'aperçu").click(),
        async () => {
          await press(page, "DZ");
        },
        async () => {
          // The sea, beside Senegal.
          const box = await senegalOf(page).boundingBox();
          await page.mouse.click((box?.x ?? 0) + 4, (box?.y ?? 0) + 40);
        },
      ]) {
        await press(page, "DZ");
        await expect(previewOf(page)).toBeVisible();
        await settled(page);
        await close();
        await expect(previewOf(page)).toBeHidden();
      }
      await expect(pinOf(page, "DZ")).not.toHaveAttribute("data-active");
    });

    for (const colorScheme of ["light", "dark"] as const) {
      test(`the preview is accessible, in ${colorScheme}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
        await page.goto("/");
        await press(page, "ML");
        await expect(previewOf(page)).toBeVisible();
        expect(await accessibilityViolations(page)).toEqual([]);

        await enlargeText(page);
        expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
        await expect(button(page, "Fermer l'aperçu")).toBeInViewport({
          ratio: 1,
        });
      });
    }

    test("the map follows the filters", async ({ page }) => {
      await page.goto("/");
      const start = await mapWidth(page);
      const easy = page.locator("label").filter({ hasText: "Facile" });
      await easy.click();

      await expect(page.locator("#map-DZ")).toHaveCSS("opacity", "0.15");
      await expect(page.locator("#map-ML")).toHaveCSS("opacity", "1");
      await expect(pinOf(page, "DZ")).toBeHidden();

      // Most of them are in Africa, already in sight.
      await settled(page);
      expect(await mapWidth(page)).toBeCloseTo(start, 0);

      await page.goto("/?region=oceanie");
      await expect(pinOf(page, "AU")).toBeInViewport({ ratio: 1 });
      await page.goto("/?niveau=facile");
      await easy.click();
      await expect(page.locator("#map-DZ")).toHaveCSS("opacity", "1");
      await settled(page);
      expect(await mapWidth(page)).toBeCloseTo(start, 0);
    });

    test("a turned screen keeps the map in place", async ({ page }) => {
      await page.goto("/");
      await page.setViewportSize({
        width: viewport.height,
        height: viewport.width,
      });
      await page.setViewportSize(viewport);
      const turned = senegalOf(page);
      await expect(turned).toBeInViewport({ ratio: 1 });
    });
  });
}

test("a country is pressed anywhere on its surface", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/");
  const { x, y } = await middleOf(page, "DZ");
  const before = await senegalOf(page).boundingBox();
  await page.mouse.click(x + 20, y + 14);

  await expect(page.getByRole("region", { name: "Algérie" })).toBeVisible();
  // Large and in sight: nothing has to move.
  await settled(page);
  expect((await senegalOf(page).boundingBox())?.x).toBeCloseTo(
    before?.x ?? 0,
    0,
  );
});

test("an island chosen from close by does not move the map away", async ({
  page,
}) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/?q=barbade");
  await settled(page);
  const { x, y } = await middleOf(page, "BB");
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -700);
  await settled(page);
  const width = await mapWidth(page);
  await press(page, "BB");

  await expect(previewOf(page)).toBeVisible();
  await settled(page);
  expect(await mapWidth(page)).toBeGreaterThanOrEqual(width - 1);
});

test("the wheel never scrolls the list from the map", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  await page.mouse.move(1000, 450);
  await page.mouse.wheel(0, 3000);
  await settled(page);
  await page.mouse.wheel(0, 600);
  await settled(page);

  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("a country cut by the edge of the map is found", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/?q=fidji");

  await expect(pinOf(page, "FJ")).toBeInViewport({ ratio: 1 });
});

test("a movement stops the framing of the results", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  const width = await mapWidth(page);
  const before = (await edgesOf(senegalOf(page))).left;
  await page.getByRole("searchbox").fill("japon");
  await page.mouse.move(1000, 450);
  await page.mouse.down();
  await page.mouse.move(1050, 450, { steps: 3 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  await settled(page);

  expect(await mapWidth(page)).toBeCloseTo(width, 0);
  expect((await edgesOf(senegalOf(page))).left - before).toBeCloseTo(50, 0);
});

test("quick presses on a button add up", async ({ page }) => {
  await page.goto("/");
  const width = await mapWidth(page);
  await button(page, "Zoomer").evaluate((element: HTMLElement) => {
    element.click();
    element.click();
    element.click();
  });
  await settled(page);

  expect((await mapWidth(page)) / width).toBeCloseTo(1.8 ** 3, 1);
});

test("the preview never covers a button of the map", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto("/");
  await expect(button(page, "Zoomer")).toBeVisible();
  await press(page, "CD");
  await expect(previewOf(page)).toBeVisible();
  await expect(button(page, "Voir le monde entier")).toBeHidden();

  await page.keyboard.press("Escape");
  await expect(button(page, "Voir le monde entier")).toBeVisible();

  // Where there is room for both, they stay.
  await page.setViewportSize(PHONE);
  await page.goto("/");
  await press(page, "DZ");
  await expect(previewOf(page)).toBeVisible();
  await expect(button(page, "Voir le monde entier")).toBeVisible();
});

test("the list still works when the map fails", async ({ page }) => {
  await page.route("**/", async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    await route.fulfill({
      response,
      body: html.replace('data-list="map-pins"', ""),
    });
  });
  await page.goto("/");
  await page.getByRole("searchbox").fill("maroc");

  await expect(rowsOf(page)).toHaveCount(1);
  await expect(button(page, "Zoomer")).toBeHidden();
  await expect(senegalOf(page)).toBeAttached();
});

for (const viewport of [PHONE, DESKTOP]) {
  test.describe(`coming back at ${viewport.width} px`, () => {
    test.use({ viewport });

    test("after a closed preview, the map has not moved", async ({ page }) => {
      await page.goto("/");
      await press(page, "CV");
      await settled(page);
      await page.keyboard.press("Escape");
      await expect(previewOf(page)).toBeHidden();
      const before = await edgesOf(senegalOf(page));
      const row = rowsOf(page).filter({ hasText: "Albanie" });
      await row.getByRole("link").click();
      await expect(page).toHaveURL("/pays/albanie");
      await page.goBack();
      await settled(page);

      const after = await edgesOf(senegalOf(page));
      expect(after.left).toBeCloseTo(before.left, 0);
      expect(after.top).toBeCloseTo(before.top, 0);
    });

    test("after a quick search, the map shows its result", async ({ page }) => {
      await page.goto("/");
      await page.getByRole("searchbox").fill("japon");
      await rowsOf(page)
        .getByRole("link")
        .evaluate((link: HTMLElement) => {
          link.click();
        });
      await expect(page).toHaveURL("/pays/japon");
      await page.goBack();
      await expect(pinOf(page, "JP")).toBeAttached();
      await settled(page);

      const { x } = await middleOf(page, "JP");
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(viewport.width);
    });

    const backLink = (page: Page) =>
      page.getByRole("link", { name: "Retour à la liste" }).click();
    for (const [way, goBack] of [
      ["the link", backLink],
      ["the browser", (page: Page) => page.goBack()],
    ] as const) {
      test(`with ${way}, the map is as it was left`, async ({ page }) => {
        await page.goto("/?niveau=facile");
        await button(page, "Zoomer").click();
        await settled(page);
        await press(page, "ML");
        await expect(previewOf(page)).toBeVisible();
        await settled(page);
        const [pin, width] = [await middleOf(page, "ML"), await mapWidth(page)];
        await previewOf(page).getByRole("link").click();
        await expect(page).toHaveURL("/pays/mali");

        await goBack(page);
        await expect(page).toHaveURL("/?niveau=facile");
        await expect(page.getByRole("region", { name: "Mali" })).toBeVisible();
        await settled(page);
        expect(await mapWidth(page)).toBeCloseTo(width, 0);
        expect((await middleOf(page, "ML")).x).toBeCloseTo(pin.x, 0);
        expect((await middleOf(page, "ML")).y).toBeCloseTo(pin.y, 0);

        // Another visit starts again from the first view.
        await page.goto("/");
        await expect(previewOf(page)).toBeHidden();
        expect(await mapWidth(page)).not.toBeCloseTo(width, 0);
      });

      test(`with ${way}, the list is as it was left`, async ({ page }) => {
        await page.goto("/");
        const row = rowsOf(page).filter({ hasText: "Maroc" });
        await row.scrollIntoViewIfNeeded();
        await settled(page);
        const before = await page.evaluate(() => window.scrollY);
        await row.getByRole("link").click();
        await expect(page).toHaveURL("/pays/maroc");

        await goBack(page);
        await expect
          .poll(() => page.evaluate(() => window.scrollY))
          .toBeCloseTo(before, -1);
        await expect(row).toBeInViewport();
      });
    }
  });
}

test("a search brings its country into view", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  await page.getByRole("searchbox").fill("japon");

  await expect(pinOf(page, "JP")).toBeInViewport({ ratio: 1 });
  await expect(pinOf(page, "JP")).toHaveAttribute("data-label");
});

test("the list and the map point at the same country", async ({ page }) => {
  await page.setViewportSize(DESKTOP);
  await page.goto("/");
  const row = rowsOf(page).filter({ hasText: "Algérie" });
  await row.hover();
  await expect(pinOf(page, "DZ")).toHaveAttribute("data-active");

  const { x, y } = await middleOf(page, "ML");
  await page.mouse.move(x, y);
  await expect(pinOf(page, "DZ")).not.toHaveAttribute("data-active");
  await expect(rowsOf(page).filter({ hasText: /^\s*Mali/ })).toHaveAttribute(
    "data-active",
  );

  // The same with the keyboard.
  await row.getByRole("link").focus();
  await expect(pinOf(page, "DZ")).toHaveAttribute("data-active");
});

test.describe("with a finger", () => {
  test.use({ viewport: PHONE, hasTouch: true });

  test("a small country is easy to press", async ({ page }) => {
    await page.goto("/");
    const { x, y } = await middleOf(page, "CV");
    // 20 px away from the middle of a symbol of 12 px.
    await page.touchscreen.tap(x, y - 20);

    await expect(page.getByRole("region", { name: "Cap-Vert" })).toBeVisible();
  });

  test("two fingers zoom the map, not the page", async ({ page }) => {
    await page.goto("/");
    const start = await mapWidth(page);
    const touch = await page.context().newCDPSession(page);
    const send = (type: string, gap: number | null) =>
      touch.send("Input.dispatchTouchEvent", {
        type: type as "touchStart",
        touchPoints:
          gap === null
            ? []
            : [
                { x: 180 - gap, y: 300, id: 0 },
                { x: 180 + gap, y: 300, id: 1 },
              ],
      });
    await send("touchStart", 30);
    for (const gap of [40, 50, 60]) await send("touchMove", gap);
    await send("touchEnd", null);

    await expect.poll(() => mapWidth(page)).toBeCloseTo(start * 2, 0);
    expect(await page.evaluate(() => window.visualViewport?.scale)).toBe(1);
  });
});

test("the line around a country keeps its width", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto("/");
  await press(page, "DZ");
  const line = page.locator('[data-list="map-chosen"]');

  await expect(line).toHaveAttribute("d", /^M/);
  await expect(line).toHaveCSS("vector-effect", "non-scaling-stroke");
  await expect(line).toHaveCSS("stroke-width", "3px");
});

test("the movements are direct for who prefers it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const start = await mapWidth(page);
  await button(page, "Zoomer").click();
  await page.evaluate(() => new Promise(requestAnimationFrame));

  expect(await mapWidth(page)).toBeCloseTo(start * 1.8, 0);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("no control is shown that would do nothing", async ({ page }) => {
    await page.goto("/");
    await expect(button(page, "Zoomer")).toBeHidden();
    await expect(previewOf(page)).toBeHidden();
  });
});
