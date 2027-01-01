import { gzipSync } from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";

export const PHONE = { width: 360, height: 640 };
export const DESKTOP = { width: 1440, height: 900 };

/** The countries shown in the list. */
export const rowsOf = (page: Page) =>
  page.locator('[data-list="country"]').filter({ visible: true });
export const namesOf = (page: Page) => rowsOf(page).locator("[data-name]");

/** The way back from a sheet to the list. */
export const backOf = (page: Page) =>
  page.getByRole("link", { name: "Retour à la liste" });

/** 200 %, without a style tag: the security policy of the site blocks it. */
export async function enlargeText(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
  });
}

/** The day of the verification is day 0, at noon in Dakar. */
export function dayAfter(verifiedOn: string, days: number): Date {
  return new Date(Date.parse(`${verifiedOn}T12:00:00Z`) + days * 86_400_000);
}

/** Opens a page and gives the compressed size of its scripts, in bytes. */
export async function scriptSize(page: Page, path: string): Promise<number> {
  const scripts: Promise<Buffer>[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "script") {
      scripts.push(response.body());
    }
  });
  await page.goto(path);
  const bodies = await Promise.all(scripts);
  return bodies.reduce((sum, body) => sum + gzipSync(body).length, 0);
}

/** Above zero, the page scrolls sideways. */
export function sidewaysOverflow(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
}

/** Words displayed on more than one line. */
export function brokenWords(element: Locator): Promise<string[]> {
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

/** Problems found by axe in the current state of the page. */
export async function accessibilityViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations;
}

/** Moves the keyboard focus forward to an element, as a visitor would. */
export async function tabTo(target: Locator): Promise<void> {
  const isFocused = () =>
    target.evaluate((element) => element === document.activeElement);
  for (let presses = 0; presses < 12; presses++) {
    if (await isFocused()) return;
    await target.page().keyboard.press("Tab");
  }
  throw new Error("The keyboard does not reach this element");
}

export async function edgesOf(element: Locator) {
  const box = await element.boundingBox();
  if (!box) throw new Error("The element is not displayed");
  return {
    top: box.y,
    bottom: box.y + box.height,
    left: box.x,
    right: box.x + box.width,
  };
}

/** The name of Senegal on the map. */
export const senegalOf = (page: Page) =>
  page.getByRole("figure").locator("text").filter({ hasText: "Sénégal" });
