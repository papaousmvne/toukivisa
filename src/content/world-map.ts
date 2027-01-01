import { geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from "d3-geo";
import {
  readOutlines,
  readMainIslands,
  ringsOf,
  type Point,
} from "./country-outlines";

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 432;

// The scale is in pixels per map unit, on the narrowest screen of each view.
const WIDE_VIEW = {
  x: 0,
  y: 0,
  width: MAP_WIDTH,
  height: MAP_HEIGHT,
  scale: 550 / MAP_WIDTH,
};
/** The part shown on a phone. WorldMap.astro repeats it in its classes. */
const PHONE_VIEW = { x: 400, y: 70, width: 250, height: 280, scale: 360 / 250 };

// In pixels: a symbol of 12 px and a thin margin around it.
const SYMBOL_RADIUS = 7;
const SYMBOL_GAP = 16;

type MapSymbol = {
  x: number;
  y: number;
  /** Where there is enough room for it. */
  onPhone: boolean;
  onWide: boolean;
};

type MapCountry<T> = {
  country: T;
  /** Null when it is too small for this map: its symbol stands for it. */
  path: string | null;
  symbol: MapSymbol;
};

type WorldMap<T> = {
  countries: MapCountry<T>[];
  /** Places without any rule, drawn without a level. */
  neutral: string;
  senegal: { path: string; labelX: number; labelY: number };
};

const SENEGAL = "686";
const ANTARCTICA = "010";

// The top of the map is the 84th parallel, without the empty Arctic ocean.
export const projection = geoNaturalEarth1().fitWidth(MAP_WIDTH, {
  type: "Sphere",
});
projection.translate([MAP_WIDTH / 2, 252]);
const pathOf = geoPath(projection);

const isSame = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1];

/** True when b is on the way from a to c, in a straight line. */
function isAligned(a: Point, b: Point, c: Point): boolean {
  const [x1, y1] = [b[0] - a[0], b[1] - a[1]];
  const [x2, y2] = [c[0] - b[0], c[1] - b[1]];
  return x1 * y2 === x2 * y1 && x1 * x2 + y1 * y2 > 0;
}

/** In whole units, without the points that change nothing. */
function simplify(ring: Point[]): Point[] {
  const points: Point[] = [];
  for (const [x, y] of ring) {
    const point: Point = [Math.round(x), Math.round(y)];
    const last = points.at(-1);
    const before = points.at(-2);
    if (last && isSame(last, point)) continue;
    if (last && before && isAligned(before, last, point)) points.pop();
    points.push(point);
  }
  return points;
}

/**
 * Each point is written from the previous one, which compresses much better
 * than what geoPath writes. An absolute start lets the paths be joined.
 */
function draw(shape: GeoPermissibleObjects): string {
  return ringsOf(shape, projection)
    .map(simplify)
    .filter((points) => points.length > 2)
    .map((points) => {
      let previous: Point = [0, 0];
      const steps = points.map(([x, y]) => {
        const step = `${x - previous[0]} ${y - previous[1]}`;
        previous = [x, y];
        return step;
      });
      const [start, ...others] = steps;
      return `M${start}l${others.join(" ").replaceAll(" -", "-")}z`;
    })
    .join("");
}

/** The distance to the closest border, negative outside of the country. */
function roomAt([x, y]: Point, rings: Point[][]): number {
  let isInside = false;
  let closest = Infinity;
  for (const ring of rings) {
    for (const [index, [x1, y1]] of ring.entries()) {
      const [x2, y2] = ring[(index + 1) % ring.length] ?? [x1, y1];
      if (y1 > y !== y2 > y && x < x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)) {
        isInside = !isInside;
      }
      const length = (x2 - x1) ** 2 + (y2 - y1) ** 2;
      const along = ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / length;
      const t = length === 0 ? 0 : Math.min(1, Math.max(0, along));
      const distance = Math.hypot(
        x - x1 - t * (x2 - x1),
        y - y1 - t * (y2 - y1),
      );
      closest = Math.min(closest, distance);
    }
  }
  return isInside ? closest : -closest;
}

const GRID = 24;

/** The point of a country with the most room around it. */
function widestPoint(shape: GeoPermissibleObjects) {
  const rings = ringsOf(shape, projection);
  const [[left, top], [right, bottom]] = pathOf.bounds(shape);
  let best = { point: [left, top] as Point, room: -Infinity };
  for (let column = 0; column <= GRID; column++) {
    for (let row = 0; row <= GRID; row++) {
      const point: Point = [
        left + ((right - left) * column) / GRID,
        top + ((bottom - top) * row) / GRID,
      ];
      const room = roomAt(point, rings);
      if (room > best.room) best = { point, room };
    }
  }
  return best;
}

/** The symbol must not be cut by the edge of the view. */
function isInView([x, y]: Point, view: typeof WIDE_VIEW): boolean {
  const margin = SYMBOL_RADIUS / view.scale;
  return (
    x >= view.x + margin &&
    x <= view.x + view.width - margin &&
    y >= view.y + margin &&
    y <= view.y + view.height - margin
  );
}

const round = (value: number) => Math.round(value * 10) / 10;

/** Places on the map the countries found by their outlineId. */
export function buildWorldMap<T extends { outlineId: string }>(
  countries: T[],
): WorldMap<T> {
  const outlines = readOutlines();
  const mainIsland = readMainIslands();

  const drawn: MapCountry<T>[] = [];
  const small: { country: T; point: Point }[] = [];
  for (const country of countries) {
    const { outlineId } = country;
    const outline = outlines.get(outlineId);
    outlines.delete(outlineId);
    if (outline) {
      const { point, room } = widestPoint(outline);
      const [x, y] = point;
      const symbol = {
        x: round(x),
        y: round(y),
        onPhone:
          room * PHONE_VIEW.scale >= SYMBOL_RADIUS &&
          isInView(point, PHONE_VIEW),
        onWide: room * WIDE_VIEW.scale >= SYMBOL_RADIUS,
      };
      drawn.push({ country, path: draw(outline), symbol });
      continue;
    }
    const island = mainIsland(outlineId);
    if (!island) throw new Error(`The map has no place for ${outlineId}`);
    small.push({ country, point: pathOf.centroid(island) });
  }

  // The small countries take the room that is left, in a fixed order.
  const placed = drawn.map(({ symbol }) => symbol);
  const placedSmall = small.map(({ country, point }): MapCountry<T> => {
    const [x, y] = point;
    const isFree = (view: "onPhone" | "onWide", scale: number) =>
      placed.every(
        (other) =>
          !other[view] ||
          Math.hypot(other.x - x, other.y - y) * scale >= SYMBOL_GAP,
      );
    const symbol: MapSymbol = {
      x: round(x),
      y: round(y),
      onPhone:
        isInView(point, PHONE_VIEW) && isFree("onPhone", PHONE_VIEW.scale),
      onWide: isInView(point, WIDE_VIEW) && isFree("onWide", WIDE_VIEW.scale),
    };
    placed.push(symbol);
    return { country, path: null, symbol };
  });

  const senegal = outlines.get(SENEGAL);
  if (!senegal) throw new Error("The map has no Senegal");
  const [[left], [, bottom]] = pathOf.bounds(senegal);
  outlines.delete(SENEGAL);
  outlines.delete(ANTARCTICA);

  return {
    countries: [...drawn, ...placedSmall],
    neutral: [...outlines.values()].map(draw).join(""),
    senegal: {
      path: draw(senegal),
      labelX: round(left),
      labelY: round(bottom),
    },
  };
}
