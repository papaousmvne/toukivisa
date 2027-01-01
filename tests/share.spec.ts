import { expect, test, type Page } from "@playwright/test";
import gb from "../data/countries/gb.json" with { type: "json" };
import {
  accessibilityViolations,
  dayAfter,
  enlargeText,
  PHONE,
  sidewaysOverflow,
  tabTo,
} from "./helpers";

const COUNTRY = "/pays/maroc";

const shareButton = (page: Page) =>
  page.getByRole("button", { name: /^(Partager|Lien copié)$/ });
const linkField = (page: Page) =>
  page.getByRole("textbox", { name: "Copiez ce lien" });

/** Replaces the menu of the system: it cannot be read by a test. */
async function replaceMenu(page: Page, failure: string | null) {
  await page.addInitScript((name) => {
    Object.defineProperty(navigator, "share", {
      value: (data: ShareData) => {
        document.documentElement.dataset["shared"] = JSON.stringify(data);
        return name
          ? Promise.reject(new DOMException("No", name))
          : Promise.resolve();
      },
    });
  }, failure);
}

async function refuseToCopy(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("Denied")) },
    });
  });
}

test.describe("on a computer", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("the button copies the link, and says so", async ({ page }) => {
    await page.clock.install();
    await page.goto(`${COUNTRY}?utm_source=mail#sources`);
    await tabTo(shareButton(page));
    await page.keyboard.press("Enter");

    await expect(shareButton(page)).toHaveText("Lien copié");
    await expect(page.getByRole("status")).toHaveText("Lien copié");
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied).toBe(`${new URL(page.url()).origin}${COUNTRY}`);
    await page.clock.fastForward(3000);
    await expect(shareButton(page)).toHaveText("Partager");
  });
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`a refused copy shows the link, in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await refuseToCopy(page);
    await page.goto(COUNTRY);
    await shareButton(page).click();

    await expect(linkField(page)).toBeFocused();
    await expect(linkField(page)).toHaveValue(new RegExp(`${COUNTRY}$`));
    expect(await accessibilityViolations(page)).toEqual([]);
  });
}

test.describe("on a phone", () => {
  test.use({ viewport: PHONE, isMobile: true, hasTouch: true });

  test("the button opens the menu of the system", async ({ page }) => {
    await replaceMenu(page, null);
    await page.goto(COUNTRY);
    await shareButton(page).tap();

    const shared = await page.locator("html").getAttribute("data-shared");
    expect(JSON.parse(shared ?? "")).toEqual({
      title: "Maroc\u00a0: sans visa, 3\u00a0mois",
      text: "Maroc avec un passeport sénégalais\u00a0: sans visa, 3\u00a0mois. Non vérifié.",
      url: page.url(),
    });
    await expect(shareButton(page)).toHaveText("Partager");
  });

  test("a closed menu changes nothing", async ({ page }) => {
    await replaceMenu(page, "AbortError");
    await refuseToCopy(page);
    await page.goto(COUNTRY);
    await shareButton(page).tap();

    await expect(page.locator("html")).toHaveAttribute("data-shared", /./);
    await expect(linkField(page)).toBeHidden();
  });

  test("a second tap while the menu opens changes nothing", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      let calls = 0;
      Object.defineProperty(navigator, "share", {
        value: () => {
          document.documentElement.dataset["calls"] = String(++calls);
          // The first menu stays open, and a browser refuses a second one.
          return calls === 1
            ? new Promise(() => undefined)
            : Promise.reject(new DOMException("Open", "InvalidStateError"));
        },
      });
    });
    await refuseToCopy(page);
    await page.goto(COUNTRY);
    await shareButton(page).tap();
    await shareButton(page).tap();

    await expect(page.locator("html")).toHaveAttribute("data-calls", "2");
    await expect(linkField(page)).toBeHidden();
  });

  // It also passes when the site is built after the sheet became too old.
  test("a sheet that became too old is shared with its doubt", async ({
    page,
  }) => {
    await replaceMenu(page, null);
    await page.clock.setFixedTime(dayAfter(gb.verifiedOn, 91));
    await page.goto("/pays/royaume-uni");
    await shareButton(page).tap();

    await expect(page.locator("html")).toHaveAttribute(
      "data-shared",
      /À confirmer\./,
    );
  });

  test("a menu that fails still gives the link", async ({ page }) => {
    await replaceMenu(page, "NotAllowedError");
    await refuseToCopy(page);
    await page.goto(COUNTRY);
    await shareButton(page).tap();

    await expect(linkField(page)).toBeVisible();
  });

  test("large text keeps the button and the link in the page", async ({
    page,
  }) => {
    await replaceMenu(page, "NotAllowedError");
    await refuseToCopy(page);
    await page.goto(COUNTRY);
    await enlargeText(page);
    await shareButton(page).tap();

    await expect(linkField(page)).toBeVisible();
    expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("no button is shown that would do nothing", async ({ page }) => {
    await page.goto(COUNTRY);

    await expect(shareButton(page)).toBeHidden();
    await expect(linkField(page)).toBeHidden();
  });
});

test("a messaging app finds the answer and its image", async ({
  page,
  request,
}) => {
  await page.goto(COUNTRY);
  const read = (property: string) =>
    page.locator(`meta[property="og:${property}"]`).getAttribute("content");

  expect(await read("title")).toBe("Maroc\u00a0: sans visa, 3\u00a0mois");
  expect(await read("description")).toContain("Non vérifié");
  const image = new URL((await read("image")) ?? "");
  expect(image.protocol).toBe("https:");

  const response = await request.get(image.pathname);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("image/png");
  const file = await response.body();
  // The size is written at the start of a PNG file.
  expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([1200, 630]);
  expect(file.length).toBeLessThan(50_000);
});
