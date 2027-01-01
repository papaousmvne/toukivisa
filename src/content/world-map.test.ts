import { describe, expect, it } from "vitest";
import reference from "../../data/reference.json";
import { buildWorldMap, MAP_HEIGHT, MAP_WIDTH, projection } from "./world-map";

const countries = Object.entries(reference).map(([code, { outlineId }]) => ({
  code,
  outlineId,
}));
const map = buildWorldMap(countries);
const find = (code: string) =>
  map.countries.find(({ country }) => country.code === code);

describe("the world map", () => {
  it("has every country of the reference once, in the picture", () => {
    expect(map.countries.map(({ country }) => country.code).toSorted()).toEqual(
      Object.keys(reference).toSorted(),
    );
    for (const { symbol } of map.countries) {
      expect(symbol.x).toBeGreaterThan(0);
      expect(symbol.x).toBeLessThan(MAP_WIDTH);
      expect(symbol.y).toBeGreaterThan(0);
      expect(symbol.y).toBeLessThan(MAP_HEIGHT);
    }
  });

  it("writes light outlines, in whole units from point to point", () => {
    const paths = map.countries.flatMap(({ path }) => path ?? []);

    for (const path of [...paths, map.neutral, map.senegal.path]) {
      expect(path).toMatch(/^(M\d+ \d+l-?\d+([ -]\d+| -\d+)*z)+$/);
    }
  });

  it("leaves neutral a country that is not given", () => {
    const withoutAlgeria = countries.filter(({ code }) => code !== "DZ");
    const algeria = find("DZ")?.path ?? "missing";

    expect(map.neutral).not.toContain(algeria);
    expect(buildWorldMap(withoutAlgeria).neutral).toContain(algeria);
  });

  it("gives a symbol to a large country, and to a small one at sea", () => {
    expect(find("DZ")?.symbol).toMatchObject({ onPhone: true, onWide: true });
    expect(find("CV")?.symbol).toMatchObject({ onPhone: true, onWide: true });
    expect(find("CV")?.path).toBeNull();
  });

  it("hides the symbols without enough room", () => {
    expect(find("LU")?.symbol).toMatchObject({ onPhone: false, onWide: false });
    expect(find("US")?.symbol).toMatchObject({ onPhone: false, onWide: true });
  });

  it.each([
    ["onPhone", 360 / 250],
    ["onWide", 550 / 1000],
  ] as const)("keeps the symbols apart: %s", (view, scale) => {
    const shown = map.countries.filter(({ symbol }) => symbol[view]);
    const close = shown.flatMap((a, index) =>
      shown
        .slice(index + 1)
        .filter(
          (b) =>
            Math.hypot(a.symbol.x - b.symbol.x, a.symbol.y - b.symbol.y) *
              scale <
            12,
        )
        .map((b) => `${a.country.code} ${b.country.code}`),
    );

    expect(shown.length).toBeGreaterThan(20);
    expect(close).toEqual([]);
  });

  it("refuses a country that it cannot place", () => {
    expect(() => buildWorldMap([{ outlineId: "999" }])).toThrow("999");
  });
});

describe("the place of the small countries", () => {
  // Longitude and latitude of the main island, or of the country.
  const PLACES: Record<string, [number, number]> = {
    AD: [1.5, 42.5],
    AG: [-61.8, 17.1],
    BB: [-59.5, 13.2],
    BH: [50.5, 26.0],
    CV: [-23.6, 15.1],
    DM: [-61.4, 15.4],
    FM: [158.2, 6.9],
    GD: [-61.7, 12.1],
    KI: [-157.4, 1.9],
    KM: [43.3, -11.7],
    KN: [-62.7, 17.3],
    LC: [-61.0, 13.9],
    LI: [9.5, 47.2],
    MC: [7.4, 43.7],
    MH: [171.2, 7.1],
    MT: [14.4, 35.9],
    MU: [57.6, -20.3],
    MV: [73.5, 4.2],
    NR: [166.9, -0.5],
    PW: [134.6, 7.5],
    SC: [55.5, -4.7],
    SG: [103.8, 1.4],
    SM: [12.5, 43.9],
    ST: [6.6, 0.2],
    TO: [-175.2, -21.2],
    TV: [179.2, -8.5],
    VA: [12.5, 41.9],
    VC: [-61.2, 13.3],
    WS: [-172.4, -13.6],
  };

  it("is checked for each of them", () => {
    const small = map.countries.filter(({ path }) => path === null);

    expect(small.map(({ country }) => country.code).toSorted()).toEqual(
      Object.keys(PLACES),
    );
  });

  it.each(Object.entries(PLACES))("%s is at %s", (code, place) => {
    const [x, y] = projection(place) ?? [NaN, NaN];
    const symbol = find(code)?.symbol ?? { x: NaN, y: NaN };

    // In map units: about 4 degrees.
    expect(Math.hypot(symbol.x - x, symbol.y - y)).toBeLessThan(12);
  });
});
