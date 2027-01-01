import {
  confidenceOverTime,
  type ConfidenceOverTime,
} from "../domain/confidence";
import { levelOf, type Level } from "../domain/level";
import type { Country } from "./country-page";
import { REGIME_LABELS } from "./labels";
import { lowerFirst, typeset } from "./typography";

type CountryRow = ConfidenceOverTime & {
  level: Level;
  /** The rule in one line, with the length of stay when it is known. */
  rule: string;
};

/** "Sans visa, 3 mois" */
export function describeRule({
  regime,
  durationText,
}: Pick<Country["rule"], "regime" | "durationText">): string {
  const stay = durationText ? `, ${lowerFirst(durationText)}` : "";
  return typeset(REGIME_LABELS[regime] + stay);
}

/** Decides what the list shows for a country. Today is a UTC date. */
export function describeRow(
  { rule, sheet }: Pick<Country, "rule" | "sheet">,
  today: string,
): CountryRow {
  return {
    level: levelOf(rule.regime),
    rule: describeRule(rule),
    ...confidenceOverTime(sheet, today),
  };
}
