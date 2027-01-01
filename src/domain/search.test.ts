import { describe, expect, it } from "vitest";
import { searchCountries } from "./search";

// Deliberately not in alphabetical order.
const countries = [
  { name: "Maroc", synonyms: ["Casablanca"] },
  { name: "Guinée-Bissau", synonyms: [] },
  { name: "Guinée", synonyms: ["Conakry"] },
  { name: "Royaume-Uni", synonyms: ["Londres", "Angleterre"] },
  { name: "Émirats arabes unis", synonyms: ["Dubaï", "Abou Dabi"] },
  { name: "Mali", synonyms: [] },
  { name: "Côte d'Ivoire", synonyms: ["Abidjan"] },
  { name: "Danemark", synonyms: [] },
];

const search = (query: string) =>
  searchCountries(countries, query).map(({ country }) => country.name);

describe("searchCountries", () => {
  it.each([
    "cote",
    "côte",
    "COTE D'IVOIRE",
    "cote d’ivoire",
    "cote d ivoire",
    "cote divoire",
    "  ivoire ",
  ])("finds Côte d'Ivoire with %j", (query) => {
    expect(search(query)).toEqual(["Côte d'Ivoire"]);
  });

  it.each(["guinee bissau", "guinée-bissau", "GuineeBissau", "bissau"])(
    "finds Guinée-Bissau with %j",
    (query) => {
      expect(search(query)).toEqual(["Guinée-Bissau"]);
    },
  );

  it.each([
    ["dubai", "Émirats arabes unis"],
    ["abou dabi", "Émirats arabes unis"],
    ["londres", "Royaume-Uni"],
  ])("finds the country behind %j", (query, name) => {
    expect(search(query)).toEqual([name]);
  });

  it.each([
    ["le maroc", "Maroc"],
    ["l'ivoire", "Côte d'Ivoire"],
    ["emirats unis", "Émirats arabes unis"],
    ["emirats dubai", "Émirats arabes unis"],
  ])("falls back to separate words for %j", (query, name) => {
    expect(search(query)).toEqual([name]);
  });

  it("does not ignore an article typed alone", () => {
    expect(search("la")).toEqual([]);
  });

  it("ranks the word fallback last", () => {
    const capes = [
      { name: "Cap-Vert", synonyms: [] },
      { name: "Afrique du Sud", synonyms: ["Le Cap"] },
    ];

    expect(
      searchCountries(capes, "le cap").map(({ country }) => country.name),
    ).toEqual(["Afrique du Sud", "Cap-Vert"]);
  });

  it("ranks name start, then other words, then synonyms", () => {
    expect(search("d")).toEqual([
      "Danemark",
      "Côte d'Ivoire",
      "Émirats arabes unis",
    ]);
  });

  it("sorts equal matches alphabetically", () => {
    expect(search("m")).toEqual(["Mali", "Maroc"]);
    expect(search("guinee")).toEqual(["Guinée", "Guinée-Bissau"]);
  });

  it("only matches from the start of a word", () => {
    expect(search("mark")).toEqual([]);
  });

  it("returns nothing for an unknown place", () => {
    expect(search("atlantide")).toEqual([]);
  });

  it.each(["", "   "])("keeps every country in order for %j", (query) => {
    expect(search(query)).toEqual(countries.map(({ name }) => name));
  });

  it.each([
    ["dubai", "Dubaï"],
    ["emirats dubai", "Dubaï"],
    ["emirats", null],
    ["emirats unis", null],
    ["le maroc", null],
    ["mar", null],
  ])("tells which other name matched %j", (query, synonym) => {
    expect(searchCountries(countries, query)[0]?.synonym).toBe(synonym);
  });
});
