import { expect, test, type Locator, type Page } from "@playwright/test";
import gb from "../data/countries/gb.json" with { type: "json" };
import {
  accessibilityViolations,
  brokenWords,
  DESKTOP,
  enlargeText,
  PHONE,
  sidewaysOverflow,
  tabTo,
} from "./helpers";

const SHEET = "/pays/royaume-uni";
const OTHER_SHEET = "/pays/cap-vert";
const TOTAL = gb.steps.length + gb.documents.length;

const boxOf = (page: Page, name: string) =>
  page.getByRole("checkbox", { name, exact: true });
const progressOf = (page: Page) => page.getByText(/^\d+ sur \d+ prêts?$/);

test("the boxes are found again, for each country", async ({ page }) => {
  await page.goto(SHEET);
  await expect(progressOf(page)).toHaveText(`0 sur ${TOTAL} prêts`);
  await boxOf(page, "Payer les frais").check();
  await boxOf(page, "Passeport").check();
  await expect(progressOf(page)).toHaveText(`2 sur ${TOTAL} prêts`);

  await page.reload();
  await expect(boxOf(page, "Payer les frais")).toBeChecked();
  await expect(boxOf(page, "Passeport")).toBeChecked();
  await expect(progressOf(page)).toHaveText(`2 sur ${TOTAL} prêts`);

  // It has a passport too.
  await page.goto(OTHER_SHEET);
  await expect(boxOf(page, "Passeport")).not.toBeChecked();
  await expect(progressOf(page)).toHaveText(/^0 sur/);
});

test("the whole row checks the box, but not its link", async ({ page }) => {
  await page.goto(SHEET);
  const row = page.getByRole("listitem").filter({ hasText: "Payer les frais" });
  await row.click();
  await expect(boxOf(page, "Payer les frais")).toBeChecked();
  await row.click();
  await expect(boxOf(page, "Payer les frais")).not.toBeChecked();

  await page
    .context()
    .route("https://www.gov.uk/**", (route) => route.fulfill({ body: "" }));
  const opened = page.waitForEvent("popup");
  await page.getByRole("link", { name: /^Remplir la demande/ }).click();
  await opened;
  await expect(boxOf(page, "Remplir la demande en ligne")).not.toBeChecked();
});

test("a number stays whole, on the line of its link", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto(SHEET);
  const number = page.getByText("1.", { exact: true });
  const link = page.getByRole("link", { name: /^Remplir la demande/ });
  const firstLine = (element: Locator) =>
    element.evaluate((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return range.getClientRects()[0]?.top;
    });

  expect(await brokenWords(number)).toEqual([]);
  expect(await firstLine(link)).toBe(await firstLine(number));
});

test("the arrow of a link is never alone on a line", async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto(SHEET);
  await page.evaluate(() => document.fonts.ready);
  const distances = await page
    .getByRole("listitem")
    .filter({ has: page.getByRole("checkbox") })
    .getByRole("link")
    .evaluateAll((links) =>
      links.map((link) => {
        const arrow = link.querySelector("svg");
        const warning = link.querySelector(".sr-only");
        if (!arrow || !warning) throw new Error("Nothing to compare");
        const words = document.createTreeWalker(link, NodeFilter.SHOW_TEXT);
        let lastLine = 0;
        while (words.nextNode()) {
          if (warning.contains(words.currentNode)) continue;
          const range = document.createRange();
          range.selectNodeContents(words.currentNode);
          for (const line of range.getClientRects()) {
            lastLine = Math.max(lastLine, line.bottom);
          }
        }
        return Math.abs(arrow.getBoundingClientRect().bottom - lastLine);
      }),
    );

  expect(distances).not.toHaveLength(0);
  expect(Math.max(...distances)).toBeLessThan(10);
});

test("the boxes work with the keyboard", async ({ page }) => {
  await page.goto(SHEET);
  const box = boxOf(page, "Payer les frais");
  await tabTo(box);
  await page.keyboard.press("Space");
  await expect(box).toBeChecked();

  await page.getByRole("button", { name: "Tout décocher" }).press("Enter");
  await expect(progressOf(page)).toHaveText(`0 sur ${TOTAL} prêts`);
  await page.reload();
  await expect(box).not.toBeChecked();
});

test("two tabs show the same boxes", async ({ page, context }) => {
  await page.goto(SHEET);
  const other = await context.newPage();
  await other.goto(SHEET);
  await boxOf(page, "Passeport").check();

  await expect(boxOf(other, "Passeport")).toBeChecked();
  await expect(progressOf(other)).toHaveText(`1 sur ${TOTAL} prêts`);
});

test("a step removed from the sheet is not counted", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "checklist:GB",
      JSON.stringify(["steps:Une ancienne démarche", "steps:Payer les frais"]),
    );
  });
  await page.goto(SHEET);

  await expect(progressOf(page)).toHaveText(`1 sur ${TOTAL} prêts`);
});

test("no box is shown when the browser keeps nothing", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get: () => {
        throw new DOMException("Denied", "SecurityError");
      },
    });
  });
  await page.goto(SHEET);

  await expect(page.getByText("1.", { exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  await expect(progressOf(page)).toBeHidden();
  await expect(page.getByText("Tout décocher")).toBeHidden();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the steps are a plain numbered list", async ({ page }) => {
    await page.goto(SHEET);

    await expect(page.getByText("2.", { exact: true })).toBeVisible();
    await expect(page.getByRole("checkbox")).toHaveCount(0);
    await expect(progressOf(page)).toBeHidden();
  });
});

for (const viewport of [PHONE, DESKTOP]) {
  test.describe(`at ${viewport.width} px`, () => {
    test.use({ viewport });

    for (const colorScheme of ["light", "dark"] as const) {
      test(`checked boxes are accessible in ${colorScheme}`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme });
        await page.goto(SHEET);
        await boxOf(page, "Passeport").check();

        expect(await accessibilityViolations(page)).toEqual([]);
      });
    }

    test("large text fits in the rows", async ({ page }) => {
      await page.goto(SHEET);
      await enlargeText(page);
      await page.evaluate(() => document.fonts.ready);
      const rows = page.getByRole("listitem");
      const cut = await rows.evaluateAll(
        (items) =>
          items.filter((item) => item.scrollWidth > item.clientWidth).length,
      );

      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      expect(cut).toBe(0);
      for (const row of await rows.all()) {
        expect(await brokenWords(row.locator("p").first())).toEqual([]);
      }
    });
  });
}
