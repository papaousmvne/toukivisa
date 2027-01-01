import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import {
  geoArea,
  geoContains,
  geoIdentity,
  geoPath,
  type GeoContext,
  type GeoPermissibleObjects,
  type GeoStreamWrapper,
} from "d3-geo";
import { feature, merge } from "topojson-client";

// Runs during the build only. The map of Natural Earth shows who controls the
// ground: docs/ARCHITECTURE.md, section 6, lists what is corrected here.

type Outline = ReturnType<typeof merge>;
type Shape = Extract<
  Parameters<typeof merge>[1],
  readonly unknown[]
>[number] & {
  id?: string | number;
  properties?: { name: string };
};
type Atlas = Parameters<typeof merge>[0] & {
  objects: { countries: { geometries: Shape[] } };
};
export type Point = [number, number];

const require = createRequire(import.meta.url);
const OUTLINES = require.resolve("world-atlas/countries-110m.json");
/** Much heavier: only for Gaza and the place of the small countries. */
const DETAILS = require.resolve("world-atlas/countries-10m.json");

const MOROCCO = "504";
const WESTERN_SAHARA = "732";
const WESTERN_SAHARA_NORTH = 27.66;

/** Pieces of land given to another place, each found by a point inside it. */
const MOVED: { name: string; at: Point; from: string; to: string }[] = [
  { name: "Crimea", at: [34.3, 45.2], from: "643", to: "804" },
  { name: "Somaliland", at: [44.1, 9.6], from: "Somaliland", to: "706" },
  { name: "N. Cyprus", at: [33.3, 35.28], from: "N. Cyprus", to: "196" },
  // A dependent territory has no rule here: it must not look like France.
  { name: "Guiana", at: [-53, 4], from: "250", to: "French Guiana" },
];

const ISRAEL = "376";
const SYRIA = "760";
const PALESTINE = "275";
const GAZA: Point = [34.4, 31.45];

// The Golan is drawn in Israel. The border goes from its eastern side to its
// western side, along the Jordan river.
const GOLAN_EAST: [Point, Point] = [
  [35.82, 33.28],
  [35.84, 32.87],
];
const GOLAN_WEST: [Point, Point] = [
  [35.63, 33.27],
  [35.64, 32.87],
];

/** By ISO number, or by name for a place that has none. */
function readShapes(path: string) {
  const atlas = JSON.parse(readFileSync(path, "utf8")) as Atlas;
  const shapes = new Map(
    atlas.objects.countries.geometries.map((shape) => [
      String(shape.id ?? shape.properties?.name),
      shape,
    ]),
  );
  return { atlas, shapes };
}

let details: ReturnType<typeof readShapes> | undefined;
/** Heavy to parse, and needed twice. */
const readDetails = () => (details ??= readShapes(DETAILS));

export function readOutlines(): Map<string, Outline> {
  const { atlas, shapes } = readShapes(OUTLINES);
  const pieces = new Map(
    [...shapes].map(([id, shape]) => [id, piecesOf(shape)]),
  );

  for (const { name, at, from, to } of MOVED) {
    const all = pieces.get(from) ?? [];
    const isMoved = (piece: Piece) => geoContains(feature(atlas, piece), at);
    const moved = all.filter(isMoved);
    if (moved.length !== 1) throw new Error(`The map has changed: ${name}`);
    pieces.set(to, [...(pieces.get(to) ?? []), ...moved]);
    const rest = all.filter((piece) => !isMoved(piece));
    if (rest.length > 0) pieces.set(from, rest);
    else pieces.delete(from);
  }

  // Most of Western Sahara is drawn in Morocco: cut at the parallel between them.
  const both = merge(atlas, [
    ...(pieces.get(MOROCCO) ?? []),
    ...(pieces.get(WESTERN_SAHARA) ?? []),
  ]);
  const outlines = new Map(
    [...pieces].map(([id, parts]) => [id, merge(atlas, parts)]),
  );
  outlines.set(MOROCCO, clip(both, WESTERN_SAHARA_NORTH, 90));
  outlines.set(WESTERN_SAHARA, clip(both, -90, WESTERN_SAHARA_NORTH));

  const [north, south] = GOLAN_EAST;
  const [northWest, southWest] = GOLAN_WEST;
  const israel = outlines.get(ISRAEL);
  const syria = outlines.get(SYRIA);
  const palestine = outlines.get(PALESTINE);
  const gaza = pieceAt(readDetails(), PALESTINE, GAZA);
  if (!israel || !syria || !palestine || !gaza) {
    throw new Error("The map has changed: Middle East");
  }
  outlines.set(ISRAEL, redraw(israel, GOLAN_EAST, GOLAN_WEST));
  outlines.set(
    SYRIA,
    redraw(syria, [south, north], [southWest, northWest, north]),
  );
  // Too small for the outlines, it only exists in the details.
  outlines.set(PALESTINE, {
    type: "MultiPolygon",
    coordinates: [...palestine.coordinates, gaza.coordinates as Point[][]],
  });
  return outlines;
}

/** Replaces two points of a border that follow each other. */
function redraw(outline: Outline, from: [Point, Point], to: Point[]): Outline {
  const isAt = (point: number[] | undefined, [x, y]: Point) =>
    point !== undefined &&
    Math.hypot((point[0] ?? 0) - x, (point[1] ?? 0) - y) < 0.02;
  let count = 0;
  const coordinates = outline.coordinates.map((polygon) =>
    polygon.map((ring) => {
      const index = ring.findIndex(
        (point, i) => isAt(point, from[0]) && isAt(ring[i + 1], from[1]),
      );
      if (index < 0) return ring;
      count++;
      return ring.toSpliced(index, 2, ...to);
    }),
  );
  if (count !== 1) throw new Error("The map has changed: a border has moved");
  return { type: "MultiPolygon", coordinates };
}

function pieceAt(
  { atlas, shapes }: ReturnType<typeof readShapes>,
  id: string,
  point: Point,
) {
  return piecesOf(shapes.get(id))
    .map((piece) => feature(atlas, piece).geometry)
    .find((piece) => geoContains(piece, point));
}

type Piece = { type: "Polygon"; arcs: number[][] };

function piecesOf(shape: Shape | undefined): Piece[] {
  if (!shape) return [];
  const polygons = shape.type === "MultiPolygon" ? shape.arcs : [shape.arcs];
  return (polygons as number[][][]).map((arcs) => ({ type: "Polygon", arcs }));
}

/** Keeps what is between two parallels. Only for an outline without holes. */
function clip(outline: Outline, south: number, north: number): Outline {
  const between = geoIdentity().clipExtent([
    [-180, south],
    [180, north],
  ]);
  return {
    type: "MultiPolygon",
    coordinates: ringsOf(outline, between).map((ring) => [
      [...ring, ...ring.slice(0, 1)],
    ]),
  };
}

/** The outline as it is drawn: projected, and cut at the edges of the map. */
export function ringsOf(
  shape: GeoPermissibleObjects,
  projection: GeoStreamWrapper,
): Point[][] {
  const rings: Point[][] = [];
  const context: GeoContext = {
    beginPath: () => undefined,
    moveTo: (x, y) => rings.push([[x, y]]),
    lineTo: (x, y) => rings.at(-1)?.push([x, y]),
    arc: () => undefined,
    closePath: () => undefined,
  };
  geoPath(projection, context)(shape);
  return rings;
}

/**
 * For the countries that are too small for the outlines: their largest island.
 * The middle of all the islands could be in another country, as for Kiribati.
 */
export function readMainIslands(): (
  id: string,
) => GeoPermissibleObjects | null {
  const { atlas, shapes } = readDetails();
  return (id) => {
    const islands = piecesOf(shapes.get(id))
      .map((piece) => feature(atlas, piece))
      .map((island) => ({ island, area: geoArea(island) }))
      // Some tiny islands are drawn inside out: they cover the whole globe.
      .filter(({ area }) => area < 2 * Math.PI)
      .toSorted((a, b) => b.area - a.area);
    return islands[0]?.island ?? null;
  };
}
