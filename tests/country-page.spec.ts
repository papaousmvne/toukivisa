import { gzipSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import cv from "../data/countries/cv.json" with { type: "json" };
import gb from "../data/countries/gb.json" with { type: "json" };

// One page per state. No test expects "Vérifié": a sheet expires after 90 days.
const SHEET = "/pays/royaume-uni";
const DOUBTFUL = "/pays/cap-vert";
const UNVERIFIED = "/pays/maroc";
const PAGES = [SHEET, DOUBTFUL, UNVERIFIED];

const PHONE = { width: 360, height: 640 };
const DESKTOP = { width: 1440, height: 900 };

/** 200 %, without a style tag: the security policy of the site blocks it. */
async function enlargeText(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
}

/** Words displayed on more than one line. */
function brokenWords(element: Locator): Promise<string[]> {
  return element.evaluate((root) => {
    const broken: string[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      for (const match of (node.textContent ?? "").matchAll(/\S+/g)) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        if (range.getClientRects().length > 1) broken.push(match[0]);
      }
    }
    return broken;
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false, viewport: PHONE });

  for (const path of [UNVERIFIED, "/"]) {
    test(`${path} ships no script`, async ({ request }) => {
      const html = await (await request.get(path)).text();

      expect(html).toContain("<h1");
      expect(html).not.toContain("<script");
    });
  }

  for (const path of PAGES) {
    test(`${path} only opens other sites in a new tab`, async ({ page }) => {
      await page.goto(path);
      const external = page.locator('a[href^="https:"]');
      const newTab = page.locator('a[target="_blank"]');

      expect(await external.count()).toBeGreaterThan(0);
      await expect(external.and(newTab)).toHaveCount(await external.count());
      await expect(page.locator('a[href^="/"]').and(newTab)).toHaveCount(0);
    });
  }

  test("a sheet gives the rule, the steps and the sources", async ({
    page,
  }) => {
    await page.goto(SHEET);

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Royaume-Uni",
    );
    await expect(page.getByText("Visa avant le départ")).toBeVisible();
    await expect(page.getByRole("term")).toHaveText([
      "Séjour",
      "Coût",
      "Réponse",
    ]);
    for (const name of ["Les démarches", "Les documents", "Santé", "Sources"]) {
      await expect(page.getByRole("heading", { name })).toBeVisible();
    }
    await expect(
      page.getByRole("link", { name: "Ouvrir le site officiel" }),
    ).toHaveAttribute("href", /^https:\/\/www\.gov\.uk\//);
  });

  test("a doubtful sheet explains the doubt", async ({ page }) => {
    await page.goto(DOUBTFUL);

    const title = page.getByText("Pourquoi à confirmer");
    const date = page.getByText("Nous avons lu les sources");
    await expect(title.filter({ visible: true })).toHaveCount(1);
    await expect(date.filter({ visible: true })).toHaveCount(1);
  });

  test("an unverified country credits Wikipedia", async ({ page }) => {
    await page.goto(UNVERIFIED);

    await expect(
      page.getByText("Nous n'avons pas encore vérifié cette information."),
    ).toBeVisible();
    await expect(page.getByRole("term")).toHaveText(["Séjour"]);
    await expect(page.getByRole("link", { name: /Wikipédia/ })).toHaveAttribute(
      "href",
      /oldid=\d+$/,
    );
    await expect(
      page.getByRole("link", { name: "CC BY-SA 4.0" }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex",
    );
  });
});

/** The day of the verification is day 0, at noon in Dakar. */
function dayAfter(verifiedOn: string, days: number): Date {
  return new Date(Date.parse(`${verifiedOn}T12:00:00Z`) + days * 86_400_000);
}

// These tests also pass when the site is built after a sheet became too old.
for (const [path, { verifiedOn }] of [
  [SHEET, gb],
  [DOUBTFUL, cv],
] as const) {
  test.describe(`${path} over time`, () => {
    test("is not downgraded for 90 days", async ({ page }) => {
      await page.clock.setFixedTime(dayAfter(verifiedOn, 90));
      await page.goto(path);
      const outdated = page.locator('[data-when="outdated"]');

      await expect(outdated.filter({ visible: true })).toHaveCount(0);
    });

    for (const colorScheme of ["light", "dark"] as const) {
      test(`is to confirm after 91 days, in ${colorScheme}`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme });
        await page.clock.setFixedTime(dayAfter(verifiedOn, 91));
        await page.goto(path);
        const { violations } = await new AxeBuilder({ page }).analyze();

        await expect(
          page
            .getByText("À confirmer", { exact: true })
            .filter({ visible: true }),
        ).toHaveCount(1);
        await expect(
          page.getByText("La règle a pu changer").filter({ visible: true }),
        ).toHaveCount(1);
        await expect(
          page.locator('[data-when="fresh"]').filter({ visible: true }),
        ).toHaveCount(0);
        expect(violations).toEqual([]);
      });
    }

    test("ships less than 10 KB of script", async ({ page }) => {
      const scripts: Promise<Buffer>[] = [];
      page.on("response", (response) => {
        if (response.request().resourceType() === "script") {
          scripts.push(response.body());
        }
      });
      await page.goto(path);
      const sizes = (await Promise.all(scripts)).map(
        (body) => gzipSync(body).length,
      );

      expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThan(10_000);
    });
  });
}

for (const viewport of [PHONE, DESKTOP]) {
  test.describe(`at ${viewport.width} px`, () => {
    test.use({ viewport });

    for (const path of [...PAGES, "/", "/design"]) {
      test(`${path} does not scroll sideways`, async ({ page }) => {
        await page.goto(path);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );

        expect(overflow).toBeLessThanOrEqual(0);
      });
    }

    for (const colorScheme of ["light", "dark"] as const) {
      for (const path of [...PAGES, "/", "/page-inconnue"]) {
        test(`${path} is accessible in ${colorScheme}`, async ({ page }) => {
          await page.emulateMedia({ colorScheme });
          await page.goto(path);
          const { violations } = await new AxeBuilder({ page }).analyze();

          expect(violations).toEqual([]);
        });
      }
    }
  });
}

test.describe("on a phone", () => {
  test.use({ viewport: PHONE });

  for (const path of [...PAGES, "/design"]) {
    test(`${path} cuts no word in the key figures`, async ({ page }) => {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const figures = await page.getByRole("definition").all();

      expect(figures).not.toHaveLength(0);
      for (const figure of figures) {
        expect(await brokenWords(figure)).toEqual([]);
      }
    });
  }

  test("large text does not cut the stamps", async ({ page }) => {
    await page.goto("/design");
    await enlargeText(page);
    await page.evaluate(() => document.fonts.ready);
    const stamps = await page.getByTestId("stamp").all();

    expect(stamps).toHaveLength(5);
    for (const stamp of stamps) {
      const box = await stamp.boundingBox();
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(
        PHONE.width,
      );
      expect(await brokenWords(stamp)).toEqual([]);
    }
  });

  test("large text does not cover the details of a step", async ({ page }) => {
    await page.goto(SHEET);
    await enlargeText(page);
    await page.evaluate(() => document.fonts.ready);
    const gaps = await page.locator("main li:has(a + p)").evaluateAll((items) =>
      items.map((item) => {
        const link = item.querySelector("a");
        const detail = item.querySelector("a + p");
        if (!link || !detail) throw new Error("Nothing to compare");
        return (
          detail.getBoundingClientRect().top -
          link.getBoundingClientRect().bottom
        );
      }),
    );

    expect(gaps).not.toHaveLength(0);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0);
  });

  test("the action bar never hides the focused link", async ({ page }) => {
    await page.goto(SHEET);
    const links = await page.getByRole("link").count();

    for (let index = 0; index < links; index++) {
      await page.keyboard.press("Tab");
      const isHidden = await page.evaluate(() => {
        const bar = document.querySelector('[data-testid="action-bar"]');
        const focused = document.activeElement;
        if (!bar || !focused) throw new Error("Nothing to compare");
        if (bar.contains(focused)) return false;
        return (
          focused.getBoundingClientRect().bottom >
          bar.getBoundingClientRect().top
        );
      });

      expect(isHidden).toBe(false);
    }
  });
});
