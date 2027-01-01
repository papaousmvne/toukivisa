import { expect, test, type Page } from "@playwright/test";
import gb from "../data/countries/gb.json" with { type: "json" };
import {
  accessibilityViolations,
  dayAfter,
  DESKTOP,
  enlargeText,
  namesOf,
  PHONE,
  rowsOf,
  sidewaysOverflow,
} from "./helpers";

const countOf = async (page: Page) =>
  Number.parseInt((await page.getByRole("status").textContent()) ?? "");
const openFilters = (page: Page) =>
  page.getByRole("button", { name: /^Filtres/ });
const chip = (page: Page, name: string) =>
  page.locator("label").filter({ hasText: name });
const backOf = (page: Page) =>
  page.getByRole("link", { name: "Retour à la liste" });
const clear = (page: Page) =>
  page.getByRole("button", { name: "Tout effacer" }).first();

test.use({ viewport: PHONE });

test("levels add up, and combine with a region", async ({ page }) => {
  await page.goto("/");
  const total = await countOf(page);
  await chip(page, "Facile").click();
  const easy = await countOf(page);
  await chip(page, "Simple").click();
  const easyOrSimple = await countOf(page);
  await openFilters(page).click();
  await chip(page, "Afrique").click();
  const inAfrica = await countOf(page);

  expect(easy).toBeLessThan(easyOrSimple);
  expect(easyOrSimple).toBeLessThan(total);
  expect(inAfrica).toBeLessThan(easyOrSimple);
  expect(inAfrica).toBeGreaterThan(0);
  await expect(rowsOf(page)).toHaveCount(inAfrica);
  await expect(openFilters(page)).toHaveText("Filtres (1)");
  await expect(page).toHaveURL("/?niveau=facile,simple&region=afrique");

  await clear(page).click();
  await expect(rowsOf(page)).toHaveCount(total);
  await expect(page).toHaveURL("/");
});

test("an address opens the same list", async ({ page }) => {
  await page.goto("/?q=guinee&niveau=facile&region=afrique");

  await expect(page.getByRole("searchbox")).toHaveValue("guinee");
  await expect(page.getByRole("checkbox", { name: "Facile" })).toBeChecked();
  await expect(namesOf(page)).toHaveText(["Guinée", "Guinée-Bissau"]);
});

test("an unknown address shows the whole list", async ({ page }) => {
  await page.goto("/");
  const total = await countOf(page);
  await page.goto("/?niveau=dur&region=lune&duree=12");

  await expect(rowsOf(page)).toHaveCount(total);
});

test("a stay hides the countries where it is unknown", async ({ page }) => {
  await page.goto("/?duree=30");
  const shown = rowsOf(page);

  expect(await shown.count()).toBeGreaterThan(0);
  const days = await shown.evaluateAll((rows) =>
    rows.map((row) => Number(row.getAttribute("data-days"))),
  );
  expect(Math.min(...days)).toBeGreaterThanOrEqual(30);
});

test("a sheet that became too old is not listed as verified", async ({
  page,
}) => {
  await page.clock.setFixedTime(dayAfter(gb.verifiedOn, 91));
  await page.goto("/?q=royaume&verifie=oui");

  await expect(rowsOf(page)).toHaveCount(0);
});

test("no result proposes the best filter to remove", async ({ page }) => {
  await page.goto("/?q=maroc&niveau=facile&region=asie");
  const remove = page.getByRole("button", { name: /^Retirer « Asie » : 1\s/ });
  await remove.click();

  await expect(namesOf(page)).toHaveText(["Maroc"]);
  await expect(page).toHaveURL("/?q=maroc&niveau=facile");
  await expect(openFilters(page)).toBeFocused();
});

test("a country leads back to the same list", async ({ page }) => {
  const address = "/?q=guinee&niveau=facile";
  await page.goto(address);
  await rowsOf(page).first().getByRole("link").click();
  await backOf(page).click();

  await expect(page).toHaveURL(address);
  await expect(rowsOf(page)).toHaveCount(2);

  // A reload of the browser's own "back" gives the same list too.
  await rowsOf(page).first().getByRole("link").click();
  await page.goBack();
  await expect(page).toHaveURL(address);
  await expect(rowsOf(page)).toHaveCount(2);
});

test("a direct visit leads to the whole list", async ({ page }) => {
  await page.goto("/pays/maroc");

  await expect(backOf(page)).toHaveAttribute("href", "/");
});

test("the other link of a country leads back to the same list", async ({
  page,
}) => {
  const address = "/?q=maroc&niveau=facile";
  await page.goto(address);
  await rowsOf(page).getByRole("link").click();
  await page.getByRole("link", { name: "Voir les autres pays" }).click();

  await expect(page).toHaveURL(address);
});

test("the list follows the address when going back inside the page", async ({
  page,
}) => {
  await page.goto("/");
  const total = await countOf(page);
  await chip(page, "Facile").click();
  const easy = await countOf(page);
  await page.getByRole("link", { name: "Voir d'où elles viennent" }).click();
  await expect(page).toHaveURL("/?niveau=facile#sources");
  await chip(page, "Facile").click();
  await expect(rowsOf(page)).toHaveCount(total);
  await page.goBack();

  await expect(page).toHaveURL("/?niveau=facile");
  await expect(page.getByRole("checkbox", { name: "Facile" })).toBeChecked();
  await expect(rowsOf(page)).toHaveCount(easy);
});

test("the levels stay in place when the last one is removed", async ({
  page,
}) => {
  await page.goto("/?q=guinee&niveau=facile");
  const easy = page.getByRole("checkbox", { name: "Facile" });
  await easy.focus();
  await page.keyboard.press("Space");

  await expect(page).toHaveURL("/?q=guinee");
  await expect(easy).toBeFocused();
  await expect(chip(page, "Simple")).toBeVisible();
});

test("a button gives the result and leads to the list", async ({ page }) => {
  await page.goto("/");
  await openFilters(page).click();
  await chip(page, "Afrique").click();
  const count = await countOf(page);
  await page.getByRole("button", { name: `Voir ${count} pays` }).click();

  await expect(chip(page, "Afrique")).toBeHidden();
  await expect(rowsOf(page).first()).toBeInViewport();
  await expect(
    page.getByRole("region", { name: "Liste des pays" }),
  ).toBeFocused();
});

test("the filters close and give the focus back", async ({ page }) => {
  const dialog = page.getByRole("dialog", { name: "Filtres" });
  await page.goto("/");
  for (const close of [
    () => page.keyboard.press("Escape"),
    () => page.mouse.click(5, 5),
  ]) {
    await openFilters(page).click();
    await expect(dialog).toBeVisible();
    await close();
    await expect(dialog).toBeHidden();
    await expect(openFilters(page)).toBeFocused();
  }
});

test("a tap between the filters keeps them open", async ({ page }) => {
  const dialog = page.getByRole("dialog", { name: "Filtres" });
  await page.goto("/");
  await openFilters(page).click();
  await dialog.click({ position: { x: 8, y: 80 } });

  await expect(dialog).toBeVisible();
});

test("the filters work with the keyboard", async ({ page }) => {
  await page.goto("/");
  await openFilters(page).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect(page).toHaveURL("/?region=afrique");

  // The focus must be drawn around the label: the control itself is invisible.
  const outline = await chip(page, "Afrique").evaluate(
    (label) => getComputedStyle(label).outlineStyle,
  );
  expect(outline).toBe("solid");
});

test("the enter key keeps the search", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("searchbox").fill("dubai");
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL("/?q=dubai");
  await expect(rowsOf(page)).toHaveCount(1);
});

for (const viewport of [PHONE, DESKTOP]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`open filters are accessible at ${viewport.width} px in ${colorScheme}`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme });
      await page.goto("/?niveau=facile,difficile&region=asie&duree=90");
      await openFilters(page).click();

      expect(await accessibilityViolations(page)).toEqual([]);
      expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
    });
  }
}

test("large text does not scroll sideways", async ({ page }) => {
  await page.goto("/?niveau=facile&region=asie&q=maroc");
  await enlargeText(page);
  await openFilters(page).click();

  expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the levels are a legend", async ({ page }) => {
    await page.goto("/");

    await expect(chip(page, "Facile")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Facile" })).toBeDisabled();
    await expect(openFilters(page)).toBeHidden();
  });
});
