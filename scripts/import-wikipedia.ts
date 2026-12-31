/// <reference types="node" />
import { readFile, writeFile } from "node:fs/promises";
import { z } from "zod";
import { parseVisaTables } from "./parse-wikipedia.ts";

const PAGE = "Visa_requirements_for_Senegalese_citizens";
const WIKI = "https://en.wikipedia.org/w";
const REFERENCE = new URL("../data/reference.json", import.meta.url);
const OUTPUT = new URL("../data/import/wikipedia.json", import.meta.url);

// Names used by Wikipedia that differ from the English names of Node.
const WIKIPEDIA_NAMES: [name: string, code: string][] = [
  ["Antigua and Barbuda", "AG"],
  ["Bosnia and Herzegovina", "BA"],
  ["Côte d'Ivoire", "CI"],
  ["Czech Republic", "CZ"],
  ["Democratic Republic of the Congo", "CD"],
  ["Federated States of Micronesia", "FM"],
  ["Myanmar", "MM"],
  ["Palestine", "PS"],
  ["People's Republic of China", "CN"],
  ["Republic of the Congo", "CG"],
  ["Saint Kitts and Nevis", "KN"],
  ["Saint Lucia", "LC"],
  ["Saint Vincent and the Grenadines", "VC"],
  ["São Tomé and Príncipe", "ST"],
  ["Trinidad and Tobago", "TT"],
  ["Turkey", "TR"],
];

const Revision = z.object({
  revid: z.number(),
  timestamp: z.string(),
  slots: z.object({ main: z.object({ content: z.string() }) }),
});

const ApiResponse = z.object({
  query: z.object({
    pages: z.tuple([z.object({ revisions: z.tuple([Revision]) })]),
  }),
});

async function fetchLatestRevision() {
  const query = new URLSearchParams({
    action: "query",
    prop: "revisions",
    titles: PAGE,
    rvprop: "ids|timestamp|content",
    rvslots: "main",
    format: "json",
    formatversion: "2",
  });
  const response = await fetch(`${WIKI}/api.php?${query}`, {
    headers: { "User-Agent": "visa-table-import/1.0" },
  });
  if (!response.ok) throw new Error(`Wikipedia answered ${response.status}`);

  return ApiResponse.parse(await response.json()).query.pages[0].revisions[0];
}

async function readCodeByName(): Promise<Map<string, string>> {
  const reference: unknown = JSON.parse(await readFile(REFERENCE, "utf8"));
  const codes = Object.keys(z.record(z.string(), z.unknown()).parse(reference));
  const englishNames = new Intl.DisplayNames("en", { type: "region" });

  return new Map([
    // First, so that a missing country is reported under its Wikipedia name.
    ...WIKIPEDIA_NAMES,
    ...codes.map((code): [string, string] => [
      englishNames.of(code) ?? code,
      code,
    ]),
  ]);
}

const revision = await fetchLatestRevision();
const { rules, anomalies } = parseVisaTables(
  revision.slots.main.content,
  await readCodeByName(),
);
const codes = Object.keys(rules).sort();
if (codes.length === 0) {
  throw new Error("No rule found: the structure of the page has changed");
}

const result = {
  source: {
    title: "Visa requirements for Senegalese citizens",
    url: `${WIKI}/index.php?title=${PAGE}&oldid=${revision.revid}`,
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    revision: revision.revid,
    revisedOn: revision.timestamp.slice(0, 10),
    importedOn: new Date().toISOString().slice(0, 10),
  },
  rules: Object.fromEntries(codes.map((code) => [code, rules[code]])),
  anomalies,
};
await writeFile(OUTPUT, `${JSON.stringify(result, null, 2)}\n`);

const known = anomalies.filter(({ code }) => code !== null);
console.log(`Revision ${revision.revid}: ${codes.length} rules imported.`);
console.log(`${anomalies.length - known.length} places outside the reference.`);
console.log(`${known.length} anomalies to review in the reference countries.`);
for (const { name, reason } of known) console.log(`- ${name}: ${reason}`);
