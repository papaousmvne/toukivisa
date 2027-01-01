import { getCollection } from "astro:content";
import type { Country } from "./country-page";

/**
 * All countries in alphabetical order. A country whose imported rule was not
 * understood, and which has no sheet yet, is left out: nothing is guessed.
 */
export async function loadCountries(): Promise<Country[]> {
  const [reference, sheets, importedRules] = await Promise.all([
    getCollection("reference"),
    getCollection("countries"),
    getCollection("importedRules"),
  ]);
  const sheetByCode = new Map(sheets.map(({ data }) => [data.code, data]));
  const ruleByCode = new Map(importedRules.map(({ id, data }) => [id, data]));

  return reference
    .flatMap(({ id, data: { outlineId, name, slug, region, synonyms } }) => {
      const sheet = sheetByCode.get(id) ?? null;
      const rule = sheet ?? ruleByCode.get(id);
      return rule
        ? [{ code: id, outlineId, name, slug, region, synonyms, rule, sheet }]
        : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

/** The pages that exist once per country: they link to each other. */
export async function countryPaths() {
  const countries = await loadCountries();
  return countries.map((country) => ({
    params: { slug: country.slug },
    props: { country },
  }));
}
