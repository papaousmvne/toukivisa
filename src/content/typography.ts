const NBSP = "\u00a0";

const UNITS = "jours?|mois|semaines?|ans?|années?|heures?|escudos|euros|francs";
const NUMBER_AND_UNIT = new RegExp(
  `(\\d) (?=\\d|[£€$%]|(?:${UNITS})(?!\\p{L}))`,
  "gu",
);

/** Adds the non-breaking spaces of French typography. */
export function typeset(text: string): string {
  return text
    .replace(/ (?=[:;?!»])/g, NBSP)
    .replace(/« /g, `«${NBSP}`)
    .replace(NUMBER_AND_UNIT, `$1${NBSP}`);
}

/** "Sans visa" → "sans visa", to continue a sentence. */
export function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

// Others, such as "$" or "¥", are shared by several countries.
const CLEAR_SYMBOLS = ["EUR", "GBP"];

/** { amount: 135, currency: "GBP" } → "135 £" */
export function formatCost(cost: { amount: number; currency: string }): string {
  return new Intl.NumberFormat("fr", {
    style: "currency",
    currency: cost.currency,
    currencyDisplay: CLEAR_SYMBOLS.includes(cost.currency)
      ? "narrowSymbol"
      : "symbol",
    trailingZeroDisplay: "stripIfInteger",
  }).format(cost.amount);
}
