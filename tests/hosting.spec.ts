import { expect, test } from "@playwright/test";

const COUNTRY = "/pays/maroc";

test("a country address answers without a redirect", async ({ request }) => {
  const direct = await request.get(COUNTRY, { maxRedirects: 0 });
  const withSlash = await request.get(`${COUNTRY}/`, { maxRedirects: 0 });

  expect(direct.status()).toBe(200);
  expect(withSlash.status()).toBe(307);
  expect(withSlash.headers()["location"]).toBe(COUNTRY);
});

test("an unknown address leads back to the countries", async ({ page }) => {
  const response = await page.goto("/pays/atlantide");

  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Cette page n'existe pas.",
  );
  await expect(
    page.getByRole("link", { name: "Voir tous les pays" }),
  ).toHaveAttribute("href", "/");
});

test("pages have the security headers", async ({ request }) => {
  const headers = (await request.get(COUNTRY)).headers();

  expect(headers["content-security-policy"]).toContain("default-src 'none'");
  expect(headers["strict-transport-security"]).toContain("max-age=31536000");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["permissions-policy"]).toContain("geolocation=()");
});

test("search engines are kept out until the launch", async ({ request }) => {
  const headers = (await request.get("/")).headers();

  expect(headers["x-robots-tag"]).toBe("noindex");
});

for (const path of ["/", "/pays/royaume-uni", COUNTRY]) {
  test(`the security policy blocks nothing on ${path}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.goto(path);
    const hasFont = await page.evaluate(async () => {
      await document.fonts.ready;
      // Without a text, it checks a space, which every alphabet of the font
      // declares, even those that the page does not download.
      return document.fonts.check('16px "Overpass Variable"', "Maroc");
    });

    expect(hasFont).toBe(true);
    expect(errors).toEqual([]);
  });
}

test("files with a hash are cached for an hour", async ({ page, request }) => {
  await page.goto("/");
  const css = await page
    .locator('link[rel="stylesheet"]')
    .first()
    .getAttribute("href");
  const headers = (await request.get(css ?? "")).headers();

  expect(css).toMatch(/^\/_astro\//);
  expect(headers["cache-control"]).toBe("public, max-age=3600");
});

test("a missing file is not cached for longer", async ({ request }) => {
  const response = await request.get("/_astro/missing.css");

  expect(response.status()).toBe(404);
  expect(response.headers()["cache-control"]).toBe("public, max-age=3600");
});
