import { describe, expect, it } from "vitest";
import { confidenceLabel, describeFilter, REGIME_LABELS } from "./labels";

describe("REGIME_LABELS", () => {
  it("fits in the stamp: four words at most", () => {
    for (const label of Object.values(REGIME_LABELS)) {
      expect(label.split(" ").length).toBeLessThanOrEqual(4);
    }
  });
});

describe("confidenceLabel", () => {
  it.each([
    ["2026-12-30", "Vérifié le 30\u00a0décembre 2026"],
    ["2027-01-01", "Vérifié le 1er\u00a0janvier 2027"],
    ["2027-01-11", "Vérifié le 11\u00a0janvier 2027"],
  ])("gives the date of a verified sheet: %s", (date, expected) => {
    expect(confidenceLabel("verified", date)).toBe(expected);
  });

  it("does not show a date when the rule is not certain", () => {
    expect(confidenceLabel("to_confirm", "2026-12-30")).toBe("À confirmer");
    expect(confidenceLabel("unverified", null)).toBe("Non vérifié");
  });

  it("refuses a verified sheet without a date", () => {
    expect(() => confidenceLabel("verified", null)).toThrow("needs a date");
  });
});

describe("describeFilter", () => {
  it.each([
    ["levels", "Facile, Simple"],
    ["regions", "Asie"],
    ["minimumDays", "90\u00a0jours"],
    ["verifiedOnly", "Fiches vérifiées uniquement"],
  ] as const)("names what was chosen for %s", (key, text) => {
    const filters = {
      levels: ["easy" as const, "simple" as const],
      regions: ["asia" as const],
      minimumDays: 90,
      verifiedOnly: true,
    };

    expect(describeFilter(filters, key)).toBe(text);
  });
});
