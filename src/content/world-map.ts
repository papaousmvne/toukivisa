import { geoNaturalEarth1, geoPath, type GeoPermissibleObjects } from "d3-geo";
import {
  readOutlines,
  readMainIslands,
  ringsOf,
  type Point,
} from "./country-outlines";
import type { Frame } from "./map-camera";
import { placePins } from "./map-pins";

// Fine enough for the map to be enlarged, in whole numbers to stay light.
export const MAP_WIDTH = 4000;
export const MAP_HEIGHT = 1728;

// Pixels per map unit on the smallest map, see its width in WorldMap.astro.
const SMALLEST_SCALE = 1440 / MAP_WIDTH;
export type MapCountry<T> = {
  country: T;
  /** Null when it is too small for this map: its symbol stands for it. */
  path: string | null;
  /** Around its main land, to show the country alone. */
  frame: Frame | null;
  /** Its room is the distance to the closest border, zero without an outline. */
  symbol: { x: number; y: number; room: number; hasRoom: boolean };
};

export type WorldMap<T> = {
  /** In the order of the given countries. */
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
projection.translate([MAP_WIDTH / 2, MAP_WIDTH * 0.252]);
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

/** The point with the most room around it, on the main land of a country. */
function widestPoint(shape: GeoPermissibleObjects, frame: Frame) {
  const rings = ringsOf(shape, projection);
  const { x: left, y: top, width, height } = frame;
  let best = { point: [left, top] as Point, room: -Infinity };
  for (let column = 0; column <= GRID; column++) {
    for (let row = 0; row <= GRID; row++) {
      const point: Point = [
        left + (width * column) / GRID,
        top + (height * row) / GRID,
      ];
      const room = roomAt(point, rings);
      if (room > best.room) best = { point, room };
    }
  }
  return best;
}

/** Around the largest land only: some islands are at the end of the world. */
function frameOf(shape: GeoPermissibleObjects): Frame {
  const boxes = ringsOf(shape, projection).map((ring) => {
    const [[x, y], [right, bottom]] = geoPath().bounds({
      type: "LineString",
      coordinates: ring,
    });
    return { x, y, width: right - x, height: bottom - y };
  });
  const [main] = boxes.toSorted(
    (a, b) => b.width * b.height - a.width * a.height,
  );
  if (!main) throw new Error("A country of the map has no outline");
  return {
    x: Math.round(main.x),
    y: Math.round(main.y),
    width: Math.round(main.width),
    height: Math.round(main.height),
  };
}

/** Places on the map the countries found by their outlineId. */
export function buildWorldMap<T extends { outlineId: string }>(
  countries: T[],
): WorldMap<T> {
  const outlines = readOutlines();
  const mainIsland = readMainIslands();

  const placed = countries.map((country): MapCountry<T> => {
    const outline = outlines.get(country.outlineId);
    outlines.delete(country.outlineId);
    if (outline) {
      const frame = frameOf(outline);
      const { point, room } = widestPoint(outline, frame);
      return {
        country,
        path: draw(outline),
        frame,
        symbol: {
          x: Math.round(point[0]),
          y: Math.round(point[1]),
          room: Math.round(room),
          hasRoom: false,
        },
      };
    }
    const island = mainIsland(country.outlineId);
    if (!island) {
      throw new Error(`The map has no place for ${country.outlineId}`);
    }
    const [x, y] = pathOf.centroid(island).map(Math.round) as Point;
    return {
      country,
      path: null,
      frame: null,
      symbol: { x, y, room: 0, hasRoom: false },
    };
  });

  // Without the script, the map has its first size and no name.
  const pins = placed.map(({ symbol, frame }) => ({
    ...symbol,
    symbol,
    span: frame?.width ?? 0,
    labelWidth: Infinity,
    labelHeight: 0,
  }));
  for (const { symbol } of placePins(pins, SMALLEST_SCALE).keys()) {
    symbol.hasRoom = true;
  }

  const senegal = outlines.get(SENEGAL);
  if (!senegal) throw new Error("The map has no Senegal");
  const [[left], [, bottom]] = pathOf.bounds(senegal);
  outlines.delete(SENEGAL);
  outlines.delete(ANTARCTICA);

  return {
    countries: placed,
    neutral: [...outlines.values()].map(draw).join(""),
    senegal: {
      path: draw(senegal),
      labelX: Math.round(left),
      labelY: Math.round(bottom),
    },
  };
}
