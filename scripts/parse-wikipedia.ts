import type { z } from "zod";
import type { ImportedRule, WikipediaImport } from "../src/content/schema.ts";
import type { Regime } from "../src/domain/regime.ts";

type Rule = z.infer<typeof ImportedRule>;
type Stay = Omit<Rule, "regime">;
type Anomaly = z.infer<typeof WikipediaImport>["anomalies"][number];

// When a visa exists both online and on arrival, the import keeps the e-visa:
// unverified data must not promise an easier trip than reality.
const REGIME_BY_LABEL = new Map<string, Regime>([
  ["visa required", "embassy_visa"],
  ["evisa", "e_visa"],
  ["e-visa", "e_visa"],
  ["electronic entry visa", "e_visa"],
  ["online visitor e600 visa", "e_visa"],
  ["evisa / visa on arrival", "e_visa"],
  ["evisa/visa on arrival", "e_visa"],
  ["visa not required", "visa_free"],
  ["visa on arrival", "visa_on_arrival"],
  ["free visa on arrival", "visa_on_arrival"],
  ["free visitor's permit on arrival", "visa_on_arrival"],
  ["electronic travel authorisation", "online_authorization"],
]);

const UNITS = new Map([
  ["day", { days: 1, singular: "jour", plural: "jours" }],
  ["week", { days: 7, singular: "semaine", plural: "semaines" }],
  ["month", { days: 30, singular: "mois", plural: "mois" }],
]);

const NO_STAY: Stay = { durationDays: null, durationText: null };

/**
 * Removes comments and references, and keeps only the text of links.
 * A reference that is never closed stays, so that its cell is reported.
 */
function clean(wikitext: string): string {
  return wikitext
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*\/>|<ref[^>]*>(?:(?!<ref)[\s\S])*?<\/ref>/g, "")
    .replace(/\[\[(?:[^\]|]*\|)?([^\]|]*)\]\]/g, "$1");
}

/** Reads "{{flag|Name}}" or "{{flagicon|State}} Name", null for a header. */
function readName(cell: string): string | null {
  const name =
    /^\{\{flag\|([^{}|]+)/i.exec(cell)?.[1] ??
    /^\{\{flagicon\|[^{}]*\}\}(.+)/i.exec(cell)?.[1];
  return name?.trim() ?? null;
}

/** Returns null when the text is not understood. */
function readStay(cell: string): Stay | null {
  if (cell === "") return NO_STAY;

  const match = /^(up to )?(\d+) (day|week|month)s?$/i.exec(cell);
  const unit = UNITS.get(match?.[3]?.toLowerCase() ?? "");
  if (!match || !unit) return null;

  const count = Number(match[2]);
  const text = `${count} ${count === 1 ? unit.singular : unit.plural}`;
  return {
    durationDays: count * unit.days,
    durationText: match[1] ? `Jusqu'à ${text}` : text,
  };
}

function readRows(wikitext: string) {
  const matches = wikitext.matchAll(/^\{\|([\s\S]*?)^\|\}(?!\})/gm);
  const tables = [...matches].map(([, table = ""]) => ({
    table,
    // Tables of territories have notes where the others have the stay.
    hasStay: /^!.*allowed stay/im.test(table),
  }));
  if (!tables.some(({ hasStay }) => hasStay)) {
    throw new Error('No "Allowed stay" column: the page has changed');
  }

  return tables.flatMap(({ table, hasStay }) =>
    // Rows are split before cleaning: a broken reference stays in its row.
    table.split(/^\|-.*$/m).flatMap((row) => {
      const [nameCell = "", requirement = "", stay = ""] = clean(row)
        .split(/^\|/m)
        .slice(1)
        .map((cell) => cell.trim());
      const name = readName(nameCell);
      if (name === null) return [];

      // The template must fill the cell: any other text makes it unknown.
      const label = /^\{\{[^{}|]+\|([^{}]*)\}\}$/.exec(requirement)?.[1];
      return {
        name,
        label: (label ?? requirement).trim(),
        stay: hasStay ? stay : "",
      };
    }),
  );
}

/** Extracts one rule per known country, and lists everything left aside. */
export function parseVisaTables(
  wikitext: string,
  codeByName: ReadonlyMap<string, string>,
): { rules: Record<string, Rule>; anomalies: Anomaly[] } {
  const rules: Record<string, Rule> = {};
  const anomalies: Anomaly[] = [];
  const seenCodes = new Set<string>();

  for (const { name, label, stay } of readRows(wikitext)) {
    const code = codeByName.get(name) ?? null;
    const report = (reason: string) => anomalies.push({ name, code, reason });

    if (code === null) {
      report("Not in the country reference");
      continue;
    }
    if (seenCodes.has(code)) {
      report("Duplicate row, only the first one is kept");
      continue;
    }
    seenCodes.add(code);

    const regime = REGIME_BY_LABEL.get(label.toLowerCase());
    if (!regime) {
      report(`Unknown requirement: "${label}"`);
      continue;
    }

    const parsedStay = readStay(stay);
    if (!parsedStay) report(`Unknown stay: "${stay}"`);
    rules[code] = { regime, ...(parsedStay ?? NO_STAY) };
  }

  for (const [name, code] of codeByName) {
    if (seenCodes.has(code)) continue;
    seenCodes.add(code);
    anomalies.push({ name, code, reason: "No row in the page" });
  }

  return { rules, anomalies };
}
