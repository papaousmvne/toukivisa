import { describe, expect, it } from "vitest";
import { formatCost, typeset } from "./typography";

/** Makes the special spaces visible: "~" cannot break a line. */
const show = (text: string) => text.replace(/[\u00a0\u202f]/g, "~");

describe("typeset", () => {
  it.each([
    ["Pourquoi à confirmer ?", "Pourquoi à confirmer~?"],
    ["Santé : rien ; ou presque !", "Santé~: rien~; ou presque~!"],
    ["Le site « EASE » répond", "Le site «~EASE~» répond"],
    ["En général sous 3 semaines", "En général sous 3~semaines"],
    ["20 000 escudos par personne", "20~000~escudos par personne"],
    ["135 £ par personne", "135~£ par personne"],
    ["Une brochure de 2019 indique", "Une brochure de 2019 indique"],
    ["Les 3 ansérines", "Les 3 ansérines"],
    ["https://example.org/a?b=1", "https://example.org/a?b=1"],
  ])("%s", (text, expected) => {
    expect(show(typeset(text))).toBe(expected);
  });
});

describe("formatCost", () => {
  it.each([
    [{ amount: 135, currency: "GBP" }, "135~£"],
    [{ amount: 12.5, currency: "EUR" }, "12,50~€"],
    [{ amount: 1128, currency: "GBP" }, "1~128~£"],
    [{ amount: 0, currency: "EUR" }, "0~€"],
    [{ amount: 100, currency: "USD" }, "100~$US"],
    [{ amount: 100, currency: "CAD" }, "100~$CA"],
    [{ amount: 100, currency: "JPY" }, "100~JPY"],
    [{ amount: 100, currency: "CNY" }, "100~CNY"],
  ])("$amount $currency", (cost, expected) => {
    expect(show(formatCost(cost))).toBe(expected);
  });
});
