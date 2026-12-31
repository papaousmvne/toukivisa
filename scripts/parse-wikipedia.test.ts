import { describe, expect, it } from "vitest";
import { parseVisaTables } from "./parse-wikipedia";

const codeByName = new Map([
  ["Afghanistan", "AF"],
  ["Belgium", "BE"],
  ["Ethiopia", "ET"],
  ["Kosovo", "XK"],
  ["Tuvalu", "TV"],
]);

function countryTable(...rows: string[]): string {
  return [
    '{| class="wikitable"',
    "|-",
    "! Country",
    "! Visa requirement",
    "! Allowed stay",
    "! Notes",
    ...rows.flatMap((row) => ["|-", row]),
    "|}",
  ].join("\n");
}

const parse = (wikitext: string) => parseVisaTables(wikitext, codeByName);

describe("parseVisaTables", () => {
  it("reads a rule and ignores references and comments", () => {
    const { rules } = parse(
      countryTable(
        "| {{flag|Afghanistan}}\n| {{yes2|eVisa}}<ref>{{cite web\n| url=https://example.org/\n}}</ref><ref name=x />\n| 30 days\n| A note",
        "| {{flag|Belgium|state<!--Use state flag-->}}\n| {{no|Visa required}}\n|\n|",
      ),
    );

    expect(rules).toEqual({
      AF: { regime: "e_visa", durationDays: 30, durationText: "30 jours" },
      BE: { regime: "embassy_visa", durationDays: null, durationText: null },
    });
  });

  it.each([
    ["Visa not required", "visa_free"],
    ["Visa on arrival", "visa_on_arrival"],
    ["Free Visitor's Permit on arrival", "visa_on_arrival"],
    ["Electronic Travel Authorisation", "online_authorization"],
    ["eVisa / Visa on arrival", "e_visa"],
    ["eVisa/Visa on arrival", "e_visa"],
    ["Visa required", "embassy_visa"],
  ])("maps %j to %s", (label, regime) => {
    const { rules } = parse(
      countryTable(`| {{flag|Tuvalu}}\n| {{yes|${label}}}\n|\n|`),
    );

    expect(rules["TV"]?.regime).toBe(regime);
  });

  it.each([
    ["1 month", 30, "1 mois"],
    ["3 months", 90, "3 mois"],
    ["6 weeks", 42, "6 semaines"],
    ["up to 90 days\t", 90, "Jusqu'à 90 jours"],
  ])("converts a stay of %j", (stay, durationDays, durationText) => {
    const { rules } = parse(
      countryTable(`| {{flag|Ethiopia}}\n| {{yes2|eVisa}}\n| ${stay}\n|`),
    );

    expect(rules["ET"]).toMatchObject({ durationDays, durationText });
  });

  it("keeps the regime but reports an unreadable stay", () => {
    const { rules, anomalies } = parse(
      countryTable("| {{flag|Tuvalu}}\n| {{yes2|eVisa}}\n| it depends\n|"),
    );

    expect(rules["TV"]).toMatchObject({ regime: "e_visa", durationDays: null });
    expect(anomalies).toContainEqual({
      name: "Tuvalu",
      code: "TV",
      reason: 'Unknown stay: "it depends"',
    });
  });

  it("never guesses the regime of an unknown requirement", () => {
    const { rules, anomalies } = parse(
      countryTable("| {{flag|Tuvalu}}\n| {{yes-no|Permit required}}\n|\n|"),
    );

    expect(rules["TV"]).toBeUndefined();
    expect(anomalies).toContainEqual({
      name: "Tuvalu",
      code: "TV",
      reason: 'Unknown requirement: "Permit required"',
    });
  });

  it.each([
    "{{yes-no|Visa on arrival}} / {{yes2|eVisa}}",
    "{{yes|Visa not required}} for diplomats only",
  ])("reports a requirement with extra text: %s", (requirement) => {
    const { rules, anomalies } = parse(
      countryTable(`| {{flag|Tuvalu}}\n| ${requirement}\n|\n|`),
    );

    expect(rules["TV"]).toBeUndefined();
    expect(anomalies).toContainEqual({
      name: "Tuvalu",
      code: "TV",
      reason: `Unknown requirement: "${requirement}"`,
    });
  });

  it("keeps an unclosed reference inside its own row", () => {
    const { rules, anomalies } = parse(
      countryTable(
        "| {{flag|Tuvalu}}\n| {{no|Visa required}}<ref>open\n|\n|",
        "| {{flag|Belgium}}\n| {{no|Visa required}}<ref>closed</ref>\n| 90 days\n|",
      ),
    );

    expect(rules).toEqual({
      BE: {
        regime: "embassy_visa",
        durationDays: 90,
        durationText: "90 jours",
      },
    });
    expect(anomalies).toContainEqual({
      name: "Tuvalu",
      code: "TV",
      reason: 'Unknown requirement: "{{no|Visa required}}<ref>open"',
    });
  });

  it("does not lose a stay between two references of the same row", () => {
    const { rules, anomalies } = parse(
      countryTable(
        "| {{flag|Tuvalu}}\n| {{yes2|eVisa}}<ref>open\n| 30 days\n| Note<ref>closed</ref>",
      ),
    );

    expect(rules["TV"]).toBeUndefined();
    expect(anomalies.map(({ code }) => code)).toContain("TV");
  });

  it("finds the stay column whatever its case", () => {
    const { rules } = parse(
      countryTable("| {{flag|Tuvalu}}\n| {{yes2|eVisa}}\n| 30 days\n|").replace(
        "Allowed stay",
        "Allowed Stay",
      ),
    );

    expect(rules["TV"]?.durationDays).toBe(30);
  });

  it("stops when the stay column is missing", () => {
    const renamed = countryTable(
      "| {{flag|Tuvalu}}\n| {{yes2|eVisa}}\n| 30 days\n|",
    ).replace("Allowed stay", "Duration");

    expect(() => parse(renamed)).toThrow('No "Allowed stay" column');
  });

  it("does not read the notes of a territory as a stay", () => {
    const { rules } = parse(
      [
        countryTable(),
        "{|",
        "! Territory",
        "! Conditions of access",
        "! Notes",
        "|-",
        "| {{flag|Kosovo}}",
        "| {{no|[[Visa policy of Kosovo|Visa required]]}}",
        "| 30 days",
        "|}",
      ].join("\n"),
    );

    expect(rules["XK"]).toEqual({
      regime: "embassy_visa",
      durationDays: null,
      durationText: null,
    });
  });

  it("does not confuse a territory with the state on its flag", () => {
    const { rules, anomalies } = parse(
      countryTable(
        "| {{flagicon|Belgium}} [[Some Island]]\n| {{no|Visa required}}\n|\n|",
      ),
    );

    expect(rules["BE"]).toBeUndefined();
    expect(anomalies).toContainEqual({
      name: "Some Island",
      code: null,
      reason: "Not in the country reference",
    });
  });

  it("reports a country that has no row", () => {
    const { anomalies } = parse(
      countryTable("| {{flag|Tuvalu}}\n| {{yes2|eVisa}}\n|\n|"),
    );

    expect(anomalies).toContainEqual({
      name: "Belgium",
      code: "BE",
      reason: "No row in the page",
    });
  });
});
