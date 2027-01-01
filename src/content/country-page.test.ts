import { describe, expect, it } from "vitest";
import { describeCountry } from "./country-page";

const TODAY = "2026-06-30";
const NINETY_DAYS_AGO = "2026-04-01";
const NINETY_ONE_DAYS_AGO = "2026-03-31";

const sheet = {
  code: "GB",
  regime: "embassy_visa" as const,
  summary: "Vous demandez le visa en ligne.",
  durationDays: 180,
  durationText: "En général 6 mois au plus",
  cost: { amount: 135, currency: "GBP" },
  processingTime: null,
  steps: [
    { title: "Préparer" },
    { title: "Demander", url: "https://example.org/apply" },
  ],
  documents: [],
  health: [],
  toConfirm: null,
  sources: [
    {
      title: "Blog",
      publisher: "Someone",
      url: "https://example.org/blog",
      official: false,
      pageDate: null,
      accessedOn: TODAY,
    },
    {
      title: "Visa rules",
      publisher: "Ministry",
      url: "https://example.org/rules",
      official: true,
      pageDate: null,
      accessedOn: TODAY,
    },
  ],
  verifiedOn: TODAY,
};

const describeSheet = (changes: object = {}) => {
  const changed = { ...sheet, ...changes };
  return describeCountry({ rule: changed, sheet: changed }, TODAY);
};

const imported = {
  regime: "visa_free" as const,
  durationDays: 90,
  durationText: "90 jours",
};

describe("a verified sheet", () => {
  it("shows its summary, three figures and no notice", () => {
    expect(describeSheet()).toEqual({
      kind: "complete",
      confidence: "verified",
      summary: "Vous demandez le visa en ligne.",
      notice: null,
      outdated: {
        verifiedOn: TODAY,
        confidence: "to_confirm",
        notice: {
          icon: "alert",
          title: "Pourquoi à confirmer\u00a0?",
          paragraphs: [
            "Nous avons lu les sources le 30\u00a0juin 2026. La règle a pu changer depuis\u00a0: vérifiez-la sur le site officiel.",
          ],
        },
      },
      figures: [
        { label: "Séjour", value: "En général 6\u00a0mois au plus" },
        { label: "Coût", value: "135\u00a0£" },
        { label: "Réponse", value: null },
      ],
      checklistSize: 2,
      action: {
        href: "https://example.org/apply",
        label: "Ouvrir le site officiel",
        external: true,
      },
    });
  });

  it("links to the first official source when no step has a link", () => {
    const { action } = describeSheet({ steps: [{ title: "Préparer" }] });

    expect(action.href).toBe("https://example.org/rules");
  });
});

describe("the checklist of a sheet", () => {
  it("counts the steps and the documents", () => {
    const { checklistSize } = describeSheet({
      documents: [{ title: "Passeport" }],
    });

    expect(checklistSize).toBe(3);
  });
});

describe("a sheet to confirm", () => {
  it("is still verified after 90 days", () => {
    expect(describeSheet({ verifiedOn: NINETY_DAYS_AGO }).notice).toBeNull();
  });

  it("explains why a sheet is too old after 91 days", () => {
    const page = describeSheet({ verifiedOn: NINETY_ONE_DAYS_AGO });

    expect(page.confidence).toBe("to_confirm");
    expect(page.outdated).toBeNull();
    expect(page.notice?.paragraphs).toEqual([
      "Nous avons lu les sources le 31\u00a0mars 2026. La règle a pu changer depuis\u00a0: vérifiez-la sur le site officiel.",
    ]);
  });

  it("gives the reason, then the date", () => {
    expect(describeSheet({ toConfirm: "Durée absente." }).notice).toEqual({
      icon: "alert",
      title: "Pourquoi à confirmer\u00a0?",
      paragraphs: [
        "Durée absente.",
        "Nous avons lu les sources le 30\u00a0juin 2026.",
      ],
    });
  });

  it("prepares the explanation shown once it is too old", () => {
    const { outdated } = describeSheet({ toConfirm: "Durée absente." });

    expect(outdated?.notice?.paragraphs[0]).toBe("Durée absente.");
    expect(outdated?.notice?.paragraphs[1]).toContain("La règle a pu changer");
  });

  it("gives both explanations when the sheet is also too old", () => {
    const { notice } = describeSheet({
      toConfirm: "Durée absente.",
      verifiedOn: NINETY_ONE_DAYS_AGO,
    });

    expect(notice?.paragraphs).toHaveLength(2);
    expect(notice?.paragraphs[1]).toContain("La règle a pu changer");
  });
});

describe("an unverified country", () => {
  it("only shows the regime and the stay", () => {
    expect(describeCountry({ rule: imported, sheet: null }, TODAY)).toEqual({
      kind: "unverified",
      confidence: "unverified",
      summary: "Vous partez avec votre passeport.",
      notice: {
        icon: "question",
        title: "Non vérifié",
        paragraphs: ["Nous n'avons pas encore vérifié cette information."],
      },
      outdated: null,
      figures: [{ label: "Séjour", value: "90\u00a0jours" }],
      checklistSize: 0,
      action: { href: "/", label: "Voir les autres pays", external: false },
    });
  });
});

describe("a refused entry", () => {
  it("shows no figure and leads to the other countries", () => {
    const page = describeSheet({ regime: "entry_refused" });

    expect(page.kind).toBe("refused");
    expect(page.figures).toEqual([]);
    expect(page.checklistSize).toBe(0);
    expect(page.action.href).toBe("/");
  });
});
