import { describe, expect, it } from "vitest";
import gb from "../../data/countries/gb.json";
import { CountrySheet } from "./schema";
import { describeShare } from "./share";

const TODAY = "2026-06-30";
const sheet = { ...CountrySheet.parse(gb), verifiedOn: TODAY };
const rule = {
  regime: "visa_free" as const,
  durationDays: 90,
  durationText: "3 mois",
};

describe("describeShare", () => {
  it("gives the rule of an unverified country, and says so", () => {
    expect(describeShare({ name: "Maroc", rule, sheet: null }, TODAY)).toEqual({
      level: "easy",
      rule: "Sans visa, 3\u00a0mois",
      caveat: "Non vérifié",
      title: "Maroc\u00a0: sans visa, 3\u00a0mois",
      description:
        "Passeport sénégalais ordinaire. Niveau\u00a0: facile. Non vérifié.",
      message:
        "Maroc avec un passeport sénégalais\u00a0: sans visa, 3\u00a0mois. Non vérifié.",
      outdatedMessage: null,
    });
  });

  it("never says that a sheet is verified", () => {
    const share = describeShare(
      { name: "Royaume-Uni", rule: sheet, sheet },
      TODAY,
    );

    expect(share.caveat).toBe("Date et source sur la fiche");
    expect(JSON.stringify(share)).not.toContain("Vérifié");
  });

  it("prepares the message of a sheet that becomes too old", () => {
    const country = { name: "Royaume-Uni", rule: sheet, sheet };
    const { message, outdatedMessage } = describeShare(country, TODAY);

    expect(message).toMatch(/Date et source sur la fiche\.$/);
    expect(outdatedMessage).toMatch(/À confirmer\.$/);
  });

  it.each([
    ["doubtful", { toConfirm: "Durée absente." }],
    ["too old", { verifiedOn: "2026-03-31" }],
  ])("says that a sheet is to confirm when it is %s", (_case, changes) => {
    const changed = { ...sheet, ...changes };
    const country = { name: "Cap-Vert", rule: changed, sheet: changed };

    expect(describeShare(country, TODAY).caveat).toBe("À confirmer");
  });
});
