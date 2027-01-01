import { confidenceOverTime, type Confidence } from "../domain/confidence";
import { levelOf, type Level } from "../domain/level";
import type { Country } from "./country-page";
import { describeRule } from "./country-row";
import { CONFIDENCE_LABELS, LEVEL_LABELS } from "./labels";
import { lowerFirst, typeset } from "./typography";

/** The size that messaging apps and social networks expect, in pixels. */
export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };

export type Share = {
  level: Level;
  /** "Sans visa, 3 mois" */
  rule: string;
  /**
   * Never says "Vérifié": a messaging app keeps the preview for a long time,
   * and the sheet may be too old by then.
   */
  caveat: string;
  /** The preview of a link in a messaging app. */
  title: string;
  description: string;
  /** What the visitor sends, followed by the link. */
  message: string;
  /** The same, once the sheet is too old. Null when nothing expires. */
  outdatedMessage: string | null;
};

/** Decides what is said of a country outside of the site. Today is a UTC date. */
export function describeShare(
  { name, rule, sheet }: Pick<Country, "name" | "rule" | "sheet">,
  today: string,
): Share {
  const level = levelOf(rule.regime);
  const ruleText = describeRule(rule);
  const rest = lowerFirst(ruleText);
  const { confidence, expiry } = confidenceOverTime(sheet, today);
  const caveat = caveatOf(confidence);
  const messageWith = (ending: string) =>
    typeset(`${name} avec un passeport sénégalais : ${rest}. ${ending}.`);
  return {
    level,
    rule: ruleText,
    caveat,
    title: typeset(`${name} : ${rest}`),
    description: typeset(
      `Passeport sénégalais ordinaire. Niveau : ${LEVEL_LABELS[level].toLowerCase()}. ${caveat}.`,
    ),
    message: messageWith(caveat),
    outdatedMessage: expiry && messageWith(caveatOf(expiry.confidence)),
  };
}

function caveatOf(confidence: Confidence): string {
  return confidence === "verified"
    ? "Date et source sur la fiche"
    : CONFIDENCE_LABELS[confidence];
}
