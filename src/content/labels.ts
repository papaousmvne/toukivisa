import type { Confidence } from "../domain/confidence";
import type { Level } from "../domain/level";
import type { Regime } from "../domain/regime";

export const LEVEL_LABELS: Record<Level, string> = {
  easy: "Facile",
  simple: "Simple",
  needs_preparation: "À préparer",
  difficult: "Difficile",
  impossible: "Impossible",
};

/** Displayed in the stamp: four words at most. */
export const REGIME_LABELS: Record<Regime, string> = {
  visa_free: "Sans visa",
  visa_on_arrival: "Visa à l'arrivée",
  online_authorization: "Autorisation en ligne",
  e_visa: "Visa en ligne",
  embassy_visa: "Visa avant le départ",
  entry_refused: "Entrée refusée",
};

const dateFormat = new Intl.DateTimeFormat("fr", {
  dateStyle: "long",
  timeZone: "UTC",
});

/** "2027-01-01" → "1er janvier 2027", the day and month staying together. */
function formatDate(date: string): string {
  return dateFormat
    .format(new Date(date))
    .replace(/^1 /, "1er ")
    .replace(" ", "\u00a0");
}

export function confidenceLabel(
  confidence: Confidence,
  verifiedOn: string | null,
): string {
  switch (confidence) {
    case "verified":
      if (!verifiedOn) throw new Error("A verified sheet needs a date");
      return `Vérifié le ${formatDate(verifiedOn)}`;
    case "to_confirm":
      return "À confirmer";
    case "unverified":
      return "Non vérifié";
  }
}
