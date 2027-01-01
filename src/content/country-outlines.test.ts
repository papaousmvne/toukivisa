import { geoContains } from "d3-geo";
import { describe, expect, it } from "vitest";
import { readOutlines } from "./country-outlines";

describe("the borders of the map", () => {
  const outlines = readOutlines();
  const ownersOf = (point: [number, number]) =>
    [...outlines]
      .filter(([, outline]) => geoContains(outline, point))
      .map(([id]) => id);

  it.each([
    ["Laayoune", [-13.0, 27.1], "732"],
    ["Dakhla", [-15.6, 23.9], "732"],
    ["Tifariti", [-10.5, 26.1], "732"],
    ["Tan-Tan", [-11.0, 28.4], "504"],
    ["Rabat", [-6.7, 33.9], "504"],
    ["Simferopol", [34.1, 45.0], "804"],
    ["Kyiv", [30.5, 50.4], "804"],
    ["Moscow", [37.6, 55.7], "643"],
    ["Hargeisa", [44.1, 9.6], "706"],
    ["Mogadishu", [45.2, 2.2], "706"],
    ["Kyrenia", [33.3, 35.28], "196"],
    ["the Golan", [35.75, 33.0], "760"],
    ["Damascus", [36.3, 33.5], "760"],
    ["Tiberias", [35.5, 32.8], "376"],
    ["Gaza", [34.4, 31.45], "275"],
    ["Ramallah", [35.2, 31.9], "275"],
    ["Beersheba", [34.8, 31.25], "376"],
    ["Pristina", [21.1, 42.6], "Kosovo"],
    ["Paris", [2.3, 48.8], "250"],
    ["Saül, in French Guiana", [-53.2, 3.6], "French Guiana"],
  ] as [string, [number, number], string][])(
    "%s is in one place only",
    (_name, point, owner) => {
      expect(ownersOf(point)).toEqual([owner]);
    },
  );
});
