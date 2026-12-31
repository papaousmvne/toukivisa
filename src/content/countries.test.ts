import { describe, expect, it } from "vitest";
import { z } from "zod";
import wikipedia from "../../data/import/wikipedia.json";
import reference from "../../data/reference.json";
import territories from "../../data/territories.json";
import {
  CountryReference,
  CountrySheet,
  Territory,
  WikipediaImport,
} from "./schema";

const files = import.meta.glob<{ code: string }>(
  "../../data/countries/*.json",
  { eager: true, import: "default" },
);

const cases = Object.entries(files).map(([path, sheet]) => ({
  file: path.split("/").at(-1),
  sheet,
}));

const Code = z.string().regex(/^[A-Z]{2}$/);
const countryCodes = Object.keys(reference);

describe("country sheets", () => {
  it("are found", () => {
    expect(cases).not.toHaveLength(0);
  });

  it.each(cases)("$file is valid", ({ sheet }) => {
    expect(CountrySheet.safeParse(sheet).error).toBeUndefined();
  });

  it.each(cases)("$file is named after its country code", ({ file, sheet }) => {
    expect(file).toBe(`${sheet.code.toLowerCase()}.json`);
  });
});

describe("country reference", () => {
  it("is valid", () => {
    const { error } = z.record(Code, CountryReference).safeParse(reference);

    expect(error).toBeUndefined();
  });

  it("gives each country its own slug", () => {
    const slugs = Object.values(reference).map(({ slug }) => slug);

    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("does not contain the disputed territories", () => {
    const { error } = z.record(Code, Territory).safeParse(territories);

    expect(error).toBeUndefined();
    expect(
      countryCodes.filter((code) => Object.hasOwn(territories, code)),
    ).toEqual([]);
  });
});

describe("Wikipedia import", () => {
  const importedCodes = Object.keys(wikipedia.rules);

  it("is valid", () => {
    expect(WikipediaImport.safeParse(wikipedia).error).toBeUndefined();
  });

  it("gives every country a regime or a listed anomaly", () => {
    const covered = new Set<string | null>([
      ...importedCodes,
      ...wikipedia.anomalies.map(({ code }) => code),
    ]);

    expect(countryCodes.filter((code) => !covered.has(code))).toEqual([]);
  });

  it("only contains countries of the reference", () => {
    const known = new Set(countryCodes);

    expect(importedCodes.filter((code) => !known.has(code))).toEqual([]);
  });
});
