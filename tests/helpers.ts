import { gzipSync } from "node:zlib";
import type { Page } from "@playwright/test";

export const PHONE = { width: 360, height: 640 };
export const DESKTOP = { width: 1440, height: 900 };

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
