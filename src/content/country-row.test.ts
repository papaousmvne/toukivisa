import { describe, expect, it } from "vitest";
import gb from "../../data/countries/gb.json";
import { describeRow } from "./country-row";
import { CountrySheet } from "./schema";

const imported = {
  regime: "visa_free" as const,
  durationDays: 90,
  durationText: "90 jours",
};
const sheet = { ...CountrySheet.parse(gb), verifiedOn: "2026-04-01" };

describe("describeRow", () => {
  it("gives the rule and the stay of an unverified country", () => {
    expect(describeRow({ rule: imported, sheet: null }, "2026-06-30")).toEqual({
      level: "easy",
      rule: "Sans visa, 90\u00a0jours",
      confidence: "unverified",
      expiry: null,
    });
  });

  it("does not mention an unknown stay", () => {
    const rule = { ...imported, durationDays: null, durationText: null };

    expect(describeRow({ rule, sheet: null }, "2026-06-30").rule).toBe(
      "Sans visa",
    );
  });

  it("writes a stay given as a sentence after the comma", () => {
    const rule = { ...imported, durationText: "En général 6 mois au plus" };

    expect(describeRow({ rule, sheet: null }, "2026-06-30").rule).toBe(
      "Sans visa, en général 6\u00a0mois au plus",
    );
  });

  it("prepares the downgrade of a verified sheet", () => {
    expect(describeRow({ rule: sheet, sheet }, "2026-06-30")).toMatchObject({
      confidence: "verified",
      expiry: { verifiedOn: "2026-04-01", confidence: "to_confirm" },
    });
  });

  it("has nothing left to downgrade after 91 days", () => {
    expect(describeRow({ rule: sheet, sheet }, "2026-07-01")).toMatchObject({
      confidence: "to_confirm",
      expiry: null,
    });
  });
});
