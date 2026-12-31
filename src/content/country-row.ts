import {
  confidenceOverTime,
  type ConfidenceOverTime,
} from "../domain/confidence";
import { levelOf, type Level } from "../domain/level";
import type { Country } from "./country-page";
import { REGIME_LABELS } from "./labels";
import { typeset } from "./typography";

type CountryRow = ConfidenceOverTime & {
  level: Level;
  /** The rule in one line, with the length of stay when it is known. */
  rule: string;
};

/** Decides what the list shows for a country. Today is a UTC date. */
export function describeRow(
  { rule: { regime, durationText }, sheet }: Pick<Country, "rule" | "sheet">,
  today: string,
): CountryRow {
  const stay = durationText
    ? `, ${durationText.charAt(0).toLowerCase()}${durationText.slice(1)}`
    : "";

  return {
    level: levelOf(regime),
    rule: typeset(REGIME_LABELS[regime] + stay),
    ...confidenceOverTime(sheet, today),
  };
}
