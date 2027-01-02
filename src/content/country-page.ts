import type { z } from "zod";
import {
  confidenceOverTime,
  type ConfidenceOverTime,
} from "../domain/confidence";
import type { Region } from "../domain/region";
import { formatDate, REGIME_SUMMARIES } from "./labels";
import type { CountrySheet, ImportedRule } from "./schema";
import { formatCost, typeset } from "./typography";

export type Sheet = z.infer<typeof CountrySheet>;

export type Country = {
  /** ISO code, such as "MA". */
  code: string;
  /** Finds its outline on the map. */
  outlineId: string;
  name: string;
  slug: string;
  region: Region;
  /** Cities and other names, for the search. */
  synonyms: string[];
  /** The verified sheet when there is one, the imported rule otherwise. */
  rule: z.infer<typeof ImportedRule>;
  sheet: Sheet | null;
};

type PageNotice = {
  icon: "alert" | "question";
  title: string;
  paragraphs: string[];
};

type CountryPage = {
  /** Chooses the sections: refused entries have no steps nor documents. */
  kind: "unverified" | "refused" | "complete";
  confidence: ConfidenceOverTime["confidence"];
  summary: string;
  notice: PageNotice | null;
  /** What the page shows once the sheet is too old. Null when nothing expires. */
  outdated:
    | (NonNullable<ConfidenceOverTime["expiry"]> & {
        notice: PageNotice | null;
      })
    | null;
  figures: { label: string; value: string | null }[];
  /** Steps and documents to check. Zero when there is no checklist. */
  checklistSize: number;
  action: { href: string; label: string; official: boolean };
};

const OTHER_COUNTRIES = {
  href: "/",
  label: "Voir les autres pays",
  official: false,
};

/** Decides what a country page shows. Today is a UTC date (YYYY-MM-DD). */
export function describeCountry(
  { rule, sheet }: Pick<Country, "rule" | "sheet">,
  today: string,
): CountryPage {
  const kind = kindOf(sheet);
  const { confidence, expiry } = confidenceOverTime(sheet, today);
  return {
    kind,
    confidence,
    summary: typeset(sheet?.summary ?? REGIME_SUMMARIES[rule.regime]),
    notice: noticeOf(sheet, expiry !== null),
    outdated: expiry && { ...expiry, notice: noticeOf(sheet, false) },
    figures: figuresOf(rule, sheet),
    checklistSize:
      sheet && kind === "complete"
        ? sheet.steps.length + sheet.documents.length
        : 0,
    action:
      (sheet && kind === "complete" && officialAction(sheet)) ||
      OTHER_COUNTRIES,
  };
}

function kindOf(sheet: Sheet | null): CountryPage["kind"] {
  if (!sheet) return "unverified";
  return sheet.regime === "entry_refused" ? "refused" : "complete";
}

function noticeOf(sheet: Sheet | null, fresh: boolean): PageNotice | null {
  if (!sheet) {
    return {
      icon: "question",
      title: "Non vérifié",
      paragraphs: ["Nous n'avons pas encore vérifié cette information."],
    };
  }
  if (fresh && sheet.toConfirm === null) return null;

  const readOn = `Nous avons lu les sources le ${formatDate(sheet.verifiedOn)}.`;
  const paragraphs = [
    ...(sheet.toConfirm === null ? [] : [sheet.toConfirm]),
    fresh
      ? readOn
      : `${readOn} La règle a pu changer depuis : vérifiez-la sur le site officiel.`,
  ];
  return {
    icon: "alert",
    title: typeset("Pourquoi à confirmer ?"),
    paragraphs: paragraphs.map(typeset),
  };
}

function figuresOf(
  rule: Country["rule"],
  sheet: Sheet | null,
): CountryPage["figures"] {
  if (rule.regime === "entry_refused") return [];

  const figure = (label: string, value: string | null) => ({
    label,
    value: value === null ? null : typeset(value),
  });
  const stay = figure("Séjour", rule.durationText);
  if (!sheet) return [stay];

  return [
    stay,
    figure("Coût", sheet.cost && formatCost(sheet.cost)),
    figure("Réponse", sheet.processingTime),
  ];
}

/** The first step with a link, or else the first official source. */
function officialAction(sheet: Sheet): CountryPage["action"] | null {
  const href =
    sheet.steps.find(({ url }) => url !== undefined)?.url ??
    sheet.sources.find(({ official }) => official)?.url;
  return href
    ? { href, label: "Ouvrir le site officiel", official: true }
    : null;
}
