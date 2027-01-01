import { describe, expect, it } from "vitest";
import {
  bestRelaxation,
  matchesFilters,
  NO_FILTERS,
  type Filters,
} from "./filters";

const country = {
  level: "easy" as const,
  region: "africa" as const,
  durationDays: 30,
  confidence: "verified" as const,
};
const matches = (filters: Partial<Filters>, changes: object = {}) =>
  matchesFilters({ ...country, ...changes }, { ...NO_FILTERS, ...filters });

describe("matchesFilters", () => {
  it("keeps everything without any filter", () => {
    expect(matches({})).toBe(true);
  });

  it("accepts one of several levels or regions", () => {
    expect(matches({ levels: ["simple", "easy"] })).toBe(true);
    expect(matches({ levels: ["simple"] })).toBe(false);
    expect(matches({ regions: ["europe", "africa"] })).toBe(true);
    expect(matches({ regions: ["europe"] })).toBe(false);
  });

  it("needs every kind of filter to match", () => {
    expect(matches({ levels: ["easy"], regions: ["europe"] })).toBe(false);
  });

  it.each([
    [30, 30, true],
    [29, 30, false],
    [null, 30, false],
    [null, null, true],
  ])("with %s known days and a minimum of %s: %s", (days, minimum, kept) => {
    expect(matches({ minimumDays: minimum }, { durationDays: days })).toBe(
      kept,
    );
  });

  it("only keeps the verified sheets", () => {
    const verifiedOnly = { verifiedOnly: true };

    expect(matches(verifiedOnly)).toBe(true);
    expect(matches(verifiedOnly, { confidence: "to_confirm" })).toBe(false);
    expect(matches(verifiedOnly, { confidence: "unverified" })).toBe(false);
  });
});

describe("bestRelaxation", () => {
  const countries = [
    { ...country, durationDays: 90 },
    { ...country, region: "asia" as const },
    { ...country, region: "asia" as const },
  ];

  it("removes the filter that hides the most countries", () => {
    const filters: Filters = {
      ...NO_FILTERS,
      regions: ["asia"],
      minimumDays: 90,
    };

    expect(bestRelaxation(countries, filters)).toEqual({
      removed: "minimumDays",
      filters: { ...NO_FILTERS, regions: ["asia"] },
      count: 2,
    });
  });

  it("proposes nothing when removing one filter is not enough", () => {
    const filters: Filters = {
      ...NO_FILTERS,
      levels: ["difficult"],
      regions: ["europe"],
    };

    expect(bestRelaxation(countries, filters)).toBeNull();
    expect(bestRelaxation([], NO_FILTERS)).toBeNull();
  });
});
