import { expect, test, type Page, type Route } from "@playwright/test";
import {
  accessibilityViolations,
  backOf,
  DESKTOP,
  enlargeText,
  PHONE,
  scriptSize,
  sidewaysOverflow,
  tabTo,
} from "./helpers";

const SHEET = "/pays/royaume-uni";
const FORM = "/signaler/royaume-uni";
const MESSAGE = "La page officielle a changé : le prix n'est plus le même.";
const TURNSTILE = "https://challenges.cloudflare.com/**";

const fieldOf = (page: Page) =>
  page.getByRole("textbox", { name: "Qu'est-ce qui est faux ?" });
const sendButton = (page: Page) =>
  page.getByRole("button", { name: /Envoyer|Envoi…|Réessayer/ });
const thanks = (page: Page) => page.getByRole("heading", { name: "Merci" });

/** The real script needs the network. This one answers at once. */
const turnstileStub = (answer: "callback" | "error-callback") => ({
  contentType: "text/javascript",
  body: `window.turnstile = {
    render: (container, options) => {
      const { dataset } = document.documentElement;
      dataset.action = options.action;
      dataset.size = options.size;
      dataset.widgets = Number(dataset.widgets ?? 0) + 1;
      setTimeout(() => options["${answer}"]("XXXX.DUMMY.TOKEN.XXXX"));
      return "widget";
    },
    remove: () => {},
  };`,
});

async function replaceTurnstile(
  page: Page,
  answer: "callback" | "error-callback" = "callback",
): Promise<void> {
  await page.route(TURNSTILE, (route) => route.fulfill(turnstileStub(answer)));
}

async function sendMessage(page: Page): Promise<void> {
  await fieldOf(page).fill(MESSAGE);
  await sendButton(page).click();
}

async function answerWith(page: Page, status: number): Promise<void> {
  await page.route("/api/reports", (route) => route.fulfill({ status }));
}

test.beforeEach(({ page }) => replaceTurnstile(page));

test("a visitor reports an error, then returns to the sheet", async ({
  page,
}) => {
  await page.goto("/?q=royaume");
  await page.locator('a[href="/pays/royaume-uni"]:visible').first().click();
  await page.getByRole("link", { name: "Signaler une erreur" }).click();
  await expect(page).toHaveURL(FORM);
  await fieldOf(page).fill(MESSAGE);
  const request = page.waitForRequest("/api/reports");
  await sendButton(page).click();

  // Received by the real worker.
  await expect(thanks(page)).toBeFocused();
  await expect(fieldOf(page)).toBeHidden();
  expect((await request).postDataJSON()).toEqual({
    countryCode: "GB",
    message: MESSAGE,
    turnstileToken: "XXXX.DUMMY.TOKEN.XXXX",
  });
  await expect(page.locator("html")).toHaveAttribute("data-action", "report");

  await page.getByRole("link", { name: "Revenir à la fiche" }).click();
  await expect(page).toHaveURL(SHEET);
  // The sheet still knows the search of the visitor.
  await expect(backOf(page)).toHaveAttribute("href", "/?q=royaume");
});

test("the way back works in a new tab too", async ({ page, context }) => {
  await page.goto(SHEET);
  const opening = context.waitForEvent("page");
  await page
    .getByRole("link", { name: "Signaler une erreur" })
    .click({ modifiers: ["ControlOrMeta"] });
  const tab = await opening;
  const country = tab.getByRole("link", { name: "Royaume-Uni" });
  await country.click();
  await expect(tab).toHaveURL(SHEET);

  // The form is the first page of the tab: only the sheet comes after it.
  await tab.goBack();
  await expect(tab).toHaveURL(FORM);
  await country.click();
  await expect(tab).toHaveURL(SHEET);
});

for (const [width, size] of [
  [320, "compact"],
  [PHONE.width, "flexible"],
  [DESKTOP.width, "flexible"],
] as const) {
  test(`the anti-robot box is ${size} at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await answerWith(page, 201);
    await page.goto(FORM);
    await sendMessage(page);

    await expect(page.locator("html")).toHaveAttribute("data-size", size);
  });
}

test.describe("when the message is not sent", () => {
  for (const [status, title] of [
    [503, "Votre message n'est pas parti."],
    [400, "Votre message n'est pas parti."],
    [429, "Nous recevons trop de messages."],
    [403, "Le contrôle anti-robot n'a pas marché."],
  ] as const) {
    test(`an answer ${status} keeps it`, async ({ page }) => {
      await answerWith(page, status);
      await page.goto(FORM);
      await sendMessage(page);

      await expect(page.getByRole("status")).toContainText(title);
      await expect(fieldOf(page)).toHaveValue(MESSAGE);
      await expect(sendButton(page)).toHaveText("Réessayer");
    });
  }

  test("a lost network keeps it, and a new attempt sends it", async ({
    page,
  }) => {
    await page.route("/api/reports", (route) => route.abort());
    await page.goto(FORM);
    await sendMessage(page);
    await expect(
      page.getByText("Votre message n'est pas parti."),
    ).toBeVisible();

    await answerWith(page, 201);
    await sendButton(page).click();
    await expect(thanks(page)).toBeVisible();
  });

  test("a blocked anti-robot check keeps it", async ({ page }) => {
    await page.route(TURNSTILE, (route) => route.abort());
    await page.goto(FORM);
    await sendMessage(page);

    await expect(page.getByText("bloqueur de publicité")).toBeVisible();
    await expect(fieldOf(page)).toHaveValue(MESSAGE);

    // The script is asked again.
    await replaceTurnstile(page);
    await answerWith(page, 201);
    await sendButton(page).click();
    await expect(thanks(page)).toBeVisible();
  });

  test("a failed anti-robot check keeps it", async ({ page }) => {
    await replaceTurnstile(page, "error-callback");
    await page.goto(FORM);
    await sendMessage(page);

    await expect(
      page.getByText("Le contrôle anti-robot n'a pas marché."),
    ).toBeVisible();
    await expect(fieldOf(page)).toHaveValue(MESSAGE);
  });

  test("a very slow anti-robot check can be tried again", async ({ page }) => {
    const slowRoutes: Route[] = [];
    await page.clock.install();
    await page.route(TURNSTILE, (route) => {
      slowRoutes.push(route);
    });
    await page.goto(FORM, { waitUntil: "domcontentloaded" });
    await sendMessage(page);
    await expect(sendButton(page)).toHaveText("Envoi…");
    await page.clock.runFor(20_000);
    await expect(sendButton(page)).toHaveText("Réessayer");

    // The script arrives after the failure: nothing waits for it any more.
    await slowRoutes[0]?.fulfill(turnstileStub("callback"));
    await page.waitForFunction(() => "turnstile" in window);
    await page.clock.runFor(100);
    await expect(page.locator("html")).not.toHaveAttribute("data-widgets");

    await answerWith(page, 201);
    await sendButton(page).click();
    await page.clock.runFor(100);
    await expect(thanks(page)).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("data-widgets", "1");
  });
});

test("a second tap does not send the message twice", async ({ page }) => {
  let requests = 0;
  await page.route("/api/reports", async (route) => {
    requests++;
    await route.fulfill({ status: 201 });
  });
  await page.goto(FORM);
  await fieldOf(page).fill(MESSAGE);
  await sendButton(page).dblclick();

  await expect(thanks(page)).toBeVisible();
  expect(requests).toBe(1);
});

test("spaces are not a message", async ({ page }) => {
  await page.goto(FORM);
  await fieldOf(page).fill("  \n ");
  await sendButton(page).click();

  await expect(sendButton(page)).toHaveText("Envoyer");
  await expect(fieldOf(page)).toBeFocused();
  expect(
    await fieldOf(page).evaluate(
      (field: HTMLTextAreaElement) => field.validationMessage,
    ),
  ).toBe("Écrivez ce qui est faux.");
});

test("the keyboard is enough", async ({ page }) => {
  await answerWith(page, 201);
  await page.goto(FORM);
  await tabTo(fieldOf(page));
  await page.keyboard.type(MESSAGE);
  await tabTo(sendButton(page));
  await page.keyboard.press("Enter");

  await expect(thanks(page)).toBeFocused();
});

test("the page ships less than 15 KB of script", async ({ page }) => {
  await page.route(TURNSTILE, (route) => route.abort());
  expect(await scriptSize(page, FORM)).toBeLessThan(15_000);
});

test("only this page opens the security policy", async ({ request }) => {
  const policyOf = async (path: string) => {
    const headers = (await request.get(path)).headers();
    const policy = headers["content-security-policy"] ?? "";
    // One policy: a second one would block what the first one allows.
    expect(policy.match(/default-src/g)).toHaveLength(1);
    return Object.fromEntries(
      policy.split("; ").map((directive) => {
        const [name = "", ...values] = directive.split(" ");
        return [name, values.join(" ")];
      }),
    );
  };
  const strict = await policyOf(SHEET);

  expect(strict["script-src"]).toBe("'self'");
  expect(strict["connect-src"]).toBe("'self'");
  expect(strict).not.toHaveProperty("frame-src");
  expect(await policyOf("/")).toEqual(strict);
  expect(await policyOf("/page-inconnue")).toEqual(strict);
  expect(await policyOf(FORM)).toEqual({
    ...strict,
    "script-src": "'self' https://challenges.cloudflare.com",
    "frame-src": "https://challenges.cloudflare.com",
  });
});

test("the anti-robot script waits for someone who writes", async ({ page }) => {
  let requests = 0;
  page.on("request", (request) => {
    if (request.url().includes("challenges.cloudflare.com")) requests++;
  });
  await page.goto(FORM, { waitUntil: "networkidle" });
  expect(requests).toBe(0);

  await fieldOf(page).focus();
  await expect.poll(() => requests).toBe(1);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the page explains what is missing", async ({ page }) => {
    await page.goto(FORM);

    // Playwright finds no text inside a noscript element.
    await expect(page.locator("noscript p")).toBeVisible();
    await expect(fieldOf(page)).toBeHidden();
  });
});

for (const viewport of [PHONE, DESKTOP]) {
  test.describe(`at ${viewport.width} px`, () => {
    test.use({ viewport });

    test("it does not scroll sideways, even with large text", async ({
      page,
    }) => {
      await page.goto(FORM);
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
      await enlargeText(page);
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
    });

    for (const colorScheme of ["light", "dark"] as const) {
      test(`every step is accessible in ${colorScheme}`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await answerWith(page, 503);
        await page.goto(FORM);
        expect(await accessibilityViolations(page)).toEqual([]);

        await sendMessage(page);
        await expect(sendButton(page)).toHaveText("Réessayer");
        expect(await accessibilityViolations(page)).toEqual([]);

        await answerWith(page, 201);
        await sendButton(page).click();
        await expect(thanks(page)).toBeVisible();
        expect(await accessibilityViolations(page)).toEqual([]);
      });
    }
  });
}
