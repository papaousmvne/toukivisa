import { expect, test, type Page } from "@playwright/test";
import reference from "../data/reference.json" with { type: "json" };
import {
  accessibilityViolations,
  enlargeText,
  namesOf,
  PHONE,
  rowsOf,
  sidewaysOverflow,
  tabTo,
} from "./helpers";

const TOTAL = Object.keys(reference).length;

const fieldOf = (page: Page) =>
  page.getByRole("searchbox", { name: "Rechercher un pays ou une ville" });

const suggestionsOf = (page: Page) =>
  page.locator('[data-list="suggestion"]').filter({ visible: true });

test.use({ viewport: PHONE });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the field is visible without scrolling", async ({ page }) => {
  await expect(fieldOf(page)).toBeInViewport({ ratio: 1 });
});

for (const [query, name] of [
  ["cote", "Côte d'Ivoire"],
  ["DUBAI", "Émirats arabes unis (Dubaï)"],
  ["londres", "Royaume-Uni (Londres)"],
] as const) {
  test(`"${query}" finds ${name}`, async ({ page }) => {
    await fieldOf(page).fill(query);

    await expect(namesOf(page)).toHaveText([name]);
    await expect(page.getByRole("status")).toHaveText(/^1\spays$/);
  });
}

test("the best match comes first", async ({ page }) => {
  await fieldOf(page).fill("guinee");

  await expect(namesOf(page).first()).toHaveText("Guinée");
});

test("an empty field gives the whole list back, in order", async ({ page }) => {
  const names = await namesOf(page).allTextContents();
  await fieldOf(page).fill("dubai");
  await expect(rowsOf(page)).toHaveCount(1);
  await fieldOf(page).fill("");

  expect(names).toHaveLength(TOTAL);
  await expect(namesOf(page)).toHaveText(names);
});

test("a suggestion fills the field", async ({ page }) => {
  await expect(suggestionsOf(page)).toHaveCount(0);
  await fieldOf(page).focus();
  const suggestion = suggestionsOf(page).last();
  const city = (await suggestion.textContent()) ?? "";
  await suggestion.click();

  expect(city).not.toBe("");
  await expect(fieldOf(page)).toHaveValue(city);
  await expect(namesOf(page).first()).toContainText(`(${city})`);
  await expect(fieldOf(page)).toBeFocused();
  await expect(suggestionsOf(page)).toHaveCount(0);
});

test("a suggestion is reached with the keyboard", async ({ page }) => {
  await fieldOf(page).focus();
  await page.keyboard.press("Tab");
  await expect(suggestionsOf(page).first()).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(fieldOf(page)).not.toHaveValue("");
  await expect(fieldOf(page)).toBeFocused();
});

test("the suggestions change from one visit to another", async ({ page }) => {
  const suggestions = suggestionsOf(page);
  await page.addInitScript(() => {
    Math.random = () => 0;
  });
  await page.reload();
  await fieldOf(page).focus();
  await expect(suggestions).toHaveCount(3);
  const before = await suggestions.allTextContents();

  await page.addInitScript(() => {
    Math.random = () => 0.999;
  });
  await page.reload();
  await fieldOf(page).focus();
  await expect(suggestions).toHaveCount(3);
  await expect(suggestions).not.toHaveText(before);
});

test("the suggestions fit on one line", async ({ page }) => {
  await fieldOf(page).focus();
  // The widest names: this must hold whatever the draw.
  const tops = await suggestionsOf(page).evaluateAll((buttons) => {
    for (const [index, name] of ["Tunisie", "New York", "Le Caire"].entries()) {
      const button = buttons[index];
      if (button) button.textContent = name;
    }
    return buttons.map((button) => button.getBoundingClientRect().top);
  });

  expect(new Set(tops).size).toBe(1);
});

test("everything works with the keyboard", async ({ page }) => {
  await fieldOf(page).focus();
  await page.keyboard.type("atlantide");
  await tabTo(page.getByRole("button", { name: "Tout effacer" }));
  await page.keyboard.press("Enter");
  await expect(rowsOf(page)).toHaveCount(TOTAL);
  await expect(fieldOf(page)).toBeFocused();

  await page.keyboard.type("maroc");
  await expect(rowsOf(page)).toHaveCount(1);
  await tabTo(rowsOf(page).getByRole("link"));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/pays\/maroc$/);
});

test("coming back from a country keeps the search", async ({ page }) => {
  await fieldOf(page).fill("dubai");
  await rowsOf(page).getByRole("link").click();
  await expect(page).toHaveURL(/\/pays\/emirats-arabes-unis$/);
  await page.goBack();

  await expect(fieldOf(page)).toHaveValue("dubai");
  await expect(rowsOf(page)).toHaveCount(1);
  await expect(suggestionsOf(page)).toHaveCount(0);
});

test("nothing useless is shown when the script does not load", async ({
  page,
}) => {
  await page.route("**/_astro/*.js", (route) => route.abort());
  await page.reload();

  await expect(page.getByRole("searchbox")).toBeHidden();
  await expect(page.getByText("Suggestions")).toBeHidden();
  await expect(rowsOf(page)).toHaveCount(TOTAL);
  expect(await accessibilityViolations(page)).toEqual([]);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`no result is explained, in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await fieldOf(page).fill("atlantide");

    await expect(
      page.getByText("Aucun pays ne correspond à cette recherche."),
    ).toBeVisible();
    await expect(rowsOf(page)).toHaveCount(0);
    expect(await accessibilityViolations(page)).toEqual([]);
  });
}

test("large text does not scroll sideways", async ({ page }) => {
  await enlargeText(page);
  for (const query of ["dubai", "atlantide"]) {
    await fieldOf(page).fill(query);
    expect(await sidewaysOverflow(page)).toBeLessThanOrEqual(0);
  }
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the field is not shown", async ({ page }) => {
    await expect(page.getByRole("searchbox")).toBeHidden();
    await expect(rowsOf(page)).toHaveCount(TOTAL);
  });
});
