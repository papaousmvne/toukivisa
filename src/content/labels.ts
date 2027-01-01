import type { Confidence } from "../domain/confidence";
import type { Filters } from "../domain/filters";
import type { Level } from "../domain/level";
import type { Regime } from "../domain/regime";
import type { Region } from "../domain/region";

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

/** Used when no verified sheet gives a more precise sentence. */
export const REGIME_SUMMARIES: Record<Regime, string> = {
  visa_free: "Vous partez avec votre passeport.",
  visa_on_arrival: "Vous demandez le visa à votre arrivée.",
  online_authorization:
    "Vous demandez une autorisation en ligne avant de partir.",
  e_visa: "Vous demandez le visa en ligne avant de partir.",
  embassy_visa:
    "Vous demandez le visa avant de partir, auprès d'une ambassade ou d'un consulat.",
  entry_refused: "L'entrée est refusée aux passeports sénégalais ordinaires.",
};

export const REGION_LABELS: Record<Region, string> = {
  africa: "Afrique",
  europe: "Europe",
  middle_east: "Moyen-Orient",
  asia: "Asie",
  americas: "Amériques",
  oceania: "Océanie",
};

export const VERIFIED_ONLY_LABEL = "Fiches vérifiées uniquement";

/** What was chosen for one filter: "Facile, Simple" or "90 jours". */
export function describeFilter(filters: Filters, key: keyof Filters): string {
  switch (key) {
    case "levels":
      return filters.levels.map((level) => LEVEL_LABELS[level]).join(", ");
    case "regions":
      return filters.regions.map((region) => REGION_LABELS[region]).join(", ");
    case "minimumDays":
      return `${filters.minimumDays}\u00a0jours`;
    case "verifiedOnly":
      return VERIFIED_ONLY_LABEL;
  }
}

export const CONFIDENCE_LABELS: Record<Confidence, string> = {
  verified: "Vérifié",
  to_confirm: "À confirmer",
  unverified: "Non vérifié",
};

const dateFormat = new Intl.DateTimeFormat("fr", {
  dateStyle: "long",
  timeZone: "UTC",
});

/** "2027-01-01" → "1er janvier 2027", the day and month staying together. */
export function formatDate(date: string): string {
  return dateFormat
    .format(new Date(date))
    .replace(/^1 /, "1er ")
    .replace(" ", "\u00a0");
}

/** The date is part of the label: a verified sheet never goes without it. */
export function confidenceLabel(
  confidence: Confidence,
  verifiedOn: string | null,
): string {
  const label = CONFIDENCE_LABELS[confidence];
  if (confidence !== "verified") return label;
  if (!verifiedOn) throw new Error("A verified sheet needs a date");
  return `${label} le ${formatDate(verifiedOn)}`;
}
