import type { Filters } from "../domain/filters";
import type { Level } from "../domain/level";
import type { Region } from "../domain/region";

// The controls of the page use the same names and values as the address.

export const LEVEL_SLUGS: Record<Level, string> = {
  easy: "facile",
  simple: "simple",
  needs_preparation: "a-preparer",
  difficult: "difficile",
  impossible: "impossible",
};

export const REGION_SLUGS: Record<Region, string> = {
  africa: "afrique",
  europe: "europe",
  middle_east: "moyen-orient",
  asia: "asie",
  americas: "ameriques",
  oceania: "oceanie",
};

/** The stays that can be chosen, in days. */
export const MINIMUM_STAYS = [30, 90];

export type Criteria = Filters & { query: string };

/** Ignores any unknown value: an address can be old or typed by hand. */
export function parseCriteria(params: URLSearchParams): Criteria {
  const levels = params.getAll("niveau").join().split(",");
  const regions = params.getAll("region").join().split(",");
  const stay = params.get("duree");

  return {
    query: params.get("q") ?? "",
    levels: keysOf(LEVEL_SLUGS, levels),
    regions: keysOf(REGION_SLUGS, regions),
    minimumDays: MINIMUM_STAYS.find((days) => String(days) === stay) ?? null,
    verifiedOnly: params.get("verifie") === "oui",
  };
}

function keysOf<K extends string>(slugs: Record<K, string>, values: string[]) {
  return (Object.keys(slugs) as K[]).filter((key) =>
    values.includes(slugs[key]),
  );
}

export function paramsOf(criteria: Criteria): URLSearchParams {
  const { query, levels, regions, minimumDays, verifiedOnly } = criteria;
  return new URLSearchParams(
    Object.entries({
      q: query,
      niveau: levels.map((level) => LEVEL_SLUGS[level]).join(),
      region: regions.map((region) => REGION_SLUGS[region]).join(),
      duree: minimumDays === null ? "" : String(minimumDays),
      verifie: verifiedOnly ? "oui" : "",
    }).filter(([, value]) => value !== ""),
  );
}

/** "/?q=dubai&niveau=facile,simple", or "/" for the whole list. */
export function addressOf(criteria: Criteria): string {
  // A comma is allowed in an address, and easier to read than "%2C".
  const search = paramsOf(criteria).toString().replaceAll("%2C", ",");
  return search === "" ? "/" : `/?${search}`;
}
