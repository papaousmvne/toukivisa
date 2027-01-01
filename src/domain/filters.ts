import type { Confidence } from "./confidence";
import type { Level } from "./level";
import type { Region } from "./region";

export type Filters = {
  /** A country has one of these levels. Empty: any level. */
  levels: Level[];
  /** A country is in one of these regions. Empty: any region. */
  regions: Region[];
  minimumDays: number | null;
  verifiedOnly: boolean;
};

export const NO_FILTERS: Filters = {
  levels: [],
  regions: [],
  minimumDays: null,
  verifiedOnly: false,
};

type FilterableCountry = {
  level: Level;
  region: Region;
  /** Null when the source does not say it. */
  durationDays: number | null;
  /** As it is today, not when the page was built. */
  confidence: Confidence;
};

export function matchesFilters(
  country: FilterableCountry,
  { levels, regions, minimumDays, verifiedOnly }: Filters,
): boolean {
  if (levels.length > 0 && !levels.includes(country.level)) return false;
  if (regions.length > 0 && !regions.includes(country.region)) return false;
  // An unknown stay is never assumed to be long enough.
  if (minimumDays !== null && (country.durationDays ?? 0) < minimumDays) {
    return false;
  }
  return !verifiedOnly || country.confidence === "verified";
}

type Relaxation = { removed: keyof Filters; filters: Filters; count: number };

/** The filter whose removal gives the most countries, if one is enough. */
export function bestRelaxation(
  countries: readonly FilterableCountry[],
  filters: Filters,
): Relaxation | null {
  const keys = Object.keys(NO_FILTERS) as (keyof Filters)[];
  const relaxations = keys.map((removed) => {
    const relaxed = { ...filters, [removed]: NO_FILTERS[removed] };
    const count = countries.filter((country) =>
      matchesFilters(country, relaxed),
    ).length;
    return { removed, filters: relaxed, count };
  });
  const [best] = relaxations.toSorted((a, b) => b.count - a.count);
  return best && best.count > 0 ? best : null;
}
