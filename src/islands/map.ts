import { select } from "d3-selection";
import "d3-transition";
import {
  zoom as createZoom,
  zoomIdentity,
  type D3ZoomEvent,
  type ZoomTransform,
} from "d3-zoom";
import {
  fitFrame,
  frameAround,
  frameOfAll,
  holdsMost,
  type Camera,
  type Frame,
} from "../content/map-camera";
import { placePins, type Box, type Pin } from "../content/map-pins";
import { onShow } from "./country-list";
import { isCalm, scrollBehavior } from "./motion";
import { all, one } from "./parts";
import { keepOnLeave, readKept } from "./saved-view";

// The map is already in the page, placed by its classes: it is only moved.
// The list does not need it: if this file fails, the list still works.

type Place = Pin & {
  row: HTMLElement;
  frame: Frame;
  outline: Element | null;
  element: HTMLElement;
};
const surface = one("map-surface");
const layer = one("map-layer");
const drawing = one<SVGSVGElement>("map-drawing");
const pins = one("map-pins");
const senegal = one<SVGTextElement>("map-senegal");
const chosenOutline = one("map-chosen");
const hoveredOutline = one("map-hovered");
const controls = one("map-controls");
const preview = one("preview");
const previewText = one("preview-text");
const previewLink = one<HTMLAnchorElement>("preview-link");
const page = one("page");
const map = one("map");
const bar = one("bar");
const results = one("results");

const { width: MAP_WIDTH, height: MAP_HEIGHT } = drawing.viewBox.baseVal;
const WORLD: Frame = { x: 80, y: 40, width: 3880, height: 1660 };
// In milliseconds.
const TRAVEL_TIME = 650;
const ZOOM_TIME = 250;
// In pixels per map unit.
const LARGEST_SCALE = 6.5;
const COUNTRY_SCALE = 2.25;
const RESULTS_SCALE = 1.5;
/** In pixels: a narrower country is brought closer when it is chosen. */
const SMALLEST_TARGET = 60;

const templates = new Map(
  all<HTMLTemplateElement>("pin").map((template) => [
    template.dataset.level,
    template.content.firstElementChild,
  ]),
);

const places = all("country").map((row): Place => {
  const { code, level, x, y, room } = row.dataset;
  const element = templates.get(level)?.cloneNode(true);
  if (!(element instanceof HTMLElement)) throw new Error(`No pin: ${level}`);
  const [pinX, pinY] = [Number(x), Number(y)];
  // Its silhouette in the list shows the same part of the map.
  const box = row.querySelector("use")?.ownerSVGElement?.viewBox.baseVal;

  const name = element.querySelector("span");
  if (name) name.textContent = nameOf(row);
  element.dataset.code = code;
  element.toggleAttribute("data-small", !box);
  element.style.left = `${(pinX / MAP_WIDTH) * 100}%`;
  element.style.top = `${(pinY / MAP_HEIGHT) * 100}%`;
  return {
    row,
    element,
    outline: document.getElementById(`map-${code}`),
    frame: box ?? { x: pinX, y: pinY, width: 0, height: 0 },
    x: pinX,
    y: pinY,
    room: Number(room),
    span: box?.width ?? 0,
    labelWidth: 0,
    labelHeight: 0,
  };
});
pins.append(...places.map(({ element }) => element));
const placeOf = new Map(places.map((place) => [place.row.dataset.code, place]));

function nameOf(row: HTMLElement): string {
  return row.querySelector<HTMLElement>("[data-name]")?.dataset.name ?? "";
}

let view = zoomIdentity;
let size = { width: 0, height: 0 };
let shown: ReadonlySet<Place> = new Set(places);
let chosen: Place | null = null;
let hovered: Place | null = null;
/** Shown again when the screen changes, until the visitor moves the map. */
let goal: (() => ZoomTransform) | null = homeView;
/** Where the map is going, while it moves by itself. */
let destination: ZoomTransform | null = null;
/** Brings the results into view, a moment after the last change. */
let fitLater: ReturnType<typeof setTimeout> | undefined;

// Drawing

const senegalCorner = {
  x: Number(senegal.dataset.x),
  y: Number(senegal.dataset.y),
};
let senegalSize = { width: 0, height: 0 };
let arePinsOld = true;
let request = 0;

const drawSoon = () => {
  request ||= requestAnimationFrame(draw);
};
const drawPinsSoon = () => {
  arePinsOld = true;
  drawSoon();
};

function draw(): void {
  request = 0;
  layer.style.cssText = `top: 0; left: 0; min-width: 0; width: ${MAP_WIDTH * view.k}px; translate: ${view.x}px ${view.y}px`;
  if (!arePinsOld) return;
  arePinsOld = false;

  const right = senegalCorner.x * view.k;
  const top = senegalCorner.y * view.k;
  const senegalBox: Box = {
    left: right - senegalSize.width,
    right,
    top,
    bottom: top + senegalSize.height,
  };
  const looks = placePins([...shown], view.k, { chosen, taken: [senegalBox] });
  for (const place of places) {
    const isActive = place === chosen || place === hovered;
    const look = isActive ? "label" : looks.get(place);
    place.element.hidden = look === undefined;
    place.element.toggleAttribute("data-label", look === "label");
    place.element.toggleAttribute("data-active", isActive);
    place.row.toggleAttribute("data-active", isActive);
  }
}

/** The names have another width once the font is there. */
function measureNames(): void {
  for (const { element } of places) {
    element.hidden = false;
    element.toggleAttribute("data-label", true);
  }
  for (const place of places) {
    place.labelWidth = place.element.offsetWidth;
    place.labelHeight = place.element.offsetHeight;
  }
  senegalSize = senegal.getBoundingClientRect();
  arePinsOld = true;
  draw();
}

// Moving

const zoom = createZoom<HTMLElement, unknown>()
  // A finger always moves a little.
  .clickDistance(6)
  .on("start", ({ sourceEvent }: D3ZoomEvent<HTMLElement, unknown>) => {
    if (!sourceEvent) return;
    clearTimeout(fitLater);
    goal = null;
  })
  .on("zoom", ({ transform }: D3ZoomEvent<HTMLElement, unknown>) => {
    if (transform.k !== view.k) arePinsOld = true;
    view = transform;
    drawSoon();
  });

/** On a wide screen. Otherwise, the list is over the map. */
const isBesideList = () =>
  results.getBoundingClientRect().right <= surface.getBoundingClientRect().left;

/** Where the classes of the page put the map. */
function homeView(): ZoomTransform {
  const moved = layer.style.cssText;
  layer.style.cssText = "";
  const { left, top, width } = layer.getBoundingClientRect();
  layer.style.cssText = moved;
  const corner = surface.getBoundingClientRect();
  return zoomIdentity
    .translate(left - corner.left, top - corner.top)
    .scale(width / MAP_WIDTH);
}

const centerOn = (
  { x, y, scale }: Camera,
  middle = size.height / 2,
): ZoomTransform =>
  zoomIdentity
    .translate(size.width / 2, middle)
    .scale(scale)
    .translate(-x, -y);

/** Shows a part of the map in the middle of what nothing covers. */
function viewOf(
  frame: Frame,
  largestScale: number,
  smallestScale = zoom.scaleExtent()[0],
): ZoomTransform {
  const isBeside = isBesideList();
  const corner = surface.getBoundingClientRect();
  const top = isBeside ? 0 : bar.getBoundingClientRect().bottom;
  let bottom = isBeside ? size.height : results.offsetTop;
  if (preview.checkVisibility()) {
    bottom = Math.min(bottom, preview.getBoundingClientRect().top - corner.top);
  }
  const camera = fitFrame(frame, { width: size.width, height: bottom - top }, [
    smallestScale,
    largestScale,
  ]);
  return centerOn(camera, (top + bottom) / 2);
}

function moveTo(target: ZoomTransform, duration: number): void {
  clearTimeout(fitLater);
  if (duration === 0 || isCalm()) {
    destination = null;
    select(surface).call(zoom.transform, target);
    return;
  }
  destination = target;
  select(surface)
    .transition()
    .duration(duration)
    .call(zoom.transform, target)
    .on("end interrupt cancel", () => {
      // Another movement may have replaced this one.
      if (destination === target) destination = null;
    });
}

function show(newGoal: () => ZoomTransform, isAnimated: boolean): void {
  goal = newGoal;
  moveTo(newGoal(), isAnimated ? TRAVEL_TIME : 0);
}

/** From where the map is going: quick presses add up. */
function zoomBy(factor: number): void {
  const from = destination ?? view;
  const [smallest, largest] = zoom.scaleExtent();
  const scale = Math.min(largest, Math.max(smallest, from.k * factor));
  const [x, y] = from.invert([size.width / 2, size.height / 2]);
  goal = null;
  moveTo(
    zoom.constrain()(
      centerOn({ x, y, scale }),
      [
        [0, 0],
        [size.width, size.height],
      ],
      zoom.translateExtent(),
    ),
    ZOOM_TIME,
  );
}

/** The screen has turned, or the bars of the browser have moved. */
function followSize(): void {
  const { clientWidth: width, clientHeight: height } = surface;
  if (width === size.width && height === size.height) return;
  const [right, down] = [width - size.width, height - size.height];
  size = { width, height };

  const isBeside = isBesideList();
  const fitting = Math.min(width / MAP_WIDTH, height / MAP_HEIGHT);
  zoom
    .scaleExtent([fitting * (isBeside ? 1 : 1.15), LARGEST_SCALE])
    // Some sea all around, and more where the list covers the bottom.
    .translateExtent([
      [-480, -640],
      [MAP_WIDTH + 480, MAP_HEIGHT + (isBeside ? 512 : 1312)],
    ]);

  const { x, y, k } = destination ?? view;
  const centered = zoomIdentity.translate(x + right / 2, y + down / 2).scale(k);
  moveTo(goal ? goal() : centered, 0);
}

// The chosen country, and the one under the pointer

// A copy, and not <use>: the line keeps its width only on a path of the map.
function outline(path: Element, place: Place | null): void {
  path.setAttribute("d", place?.outline?.getAttribute("d") ?? "");
}

function hover(place: Place | null): void {
  if (place === hovered) return;
  hovered = place;
  outline(hoveredOutline, place);
  drawPinsSoon();
}

/** Shows the preview of a country, or hides it. */
function markChosen(place: Place | null): void {
  chosen = place;
  outline(chosenOutline, place);
  preview.hidden = !place;
  drawPinsSoon();
  if (!place) return;

  const text = place.row.querySelector("[data-summary]");
  previewText.replaceChildren(...(text?.cloneNode(true).childNodes ?? []));
  preview.setAttribute("aria-label", nameOf(place.row));
  previewLink.href = place.row.querySelector("a")?.href ?? "";
}

function choose(place: Place | null): void {
  if (place === chosen) return;
  const hadFocus = preview.contains(document.activeElement);
  markChosen(place);
  if (!place) {
    if (hadFocus) map.focus({ preventScroll: true });
    return;
  }

  preview.focus({ preventScroll: true });
  if (isBesideList()) {
    place.row.scrollIntoView({
      block: "center",
      behavior: scrollBehavior(),
    });
  }

  const onScreen = surface.getBoundingClientRect().top + view.applyY(place.y);
  const isCovered = onScreen > preview.getBoundingClientRect().top - 20;
  const isSmall = place.span * view.k < SMALLEST_TARGET;
  // Never further than what the visitor sees.
  const closer = viewOf(frameAround(place.frame), COUNTRY_SCALE, view.k);
  if (isCovered || (isSmall && closer.k > view.k)) {
    goal = null;
    moveTo(closer, TRAVEL_TIME);
  }
}

// Coming back

type MapView = {
  /** Null for the first view, which depends on the screen. */
  camera: Camera | null;
  chosen: string | null;
};

function readView(): MapView {
  const target = destination ?? view;
  const [x, y] = target.invert([size.width / 2, size.height / 2]);
  return {
    camera: goal === homeView ? null : { x, y, scale: target.k },
    chosen: chosen?.row.dataset.code ?? null,
  };
}

function restoreView({ camera, chosen: code }: MapView): void {
  markChosen(placeOf.get(code ?? undefined) ?? null);
  if (!camera) return;
  goal = null;
  moveTo(centerOn(camera), 0);
}

// Filters

/** Keeps only some countries on the map, and brings them into view. */
function showOnly(rows: ReadonlySet<HTMLElement>, isAnimated: boolean): void {
  const found = places.filter(({ row }) => rows.has(row));
  if (found.length === shown.size && found.every((place) => shown.has(place))) {
    return;
  }
  shown = new Set(found);
  choose(null);
  hover(null);
  for (const place of places) {
    place.outline?.toggleAttribute("data-off", !shown.has(place));
  }
  drawPinsSoon();

  clearTimeout(fitLater);
  if (found.length === 0) return;
  const fit = () => {
    show(() => viewOfAll(found), isAnimated);
  };
  // Not at each letter.
  if (isAnimated) fitLater = setTimeout(fit, 250);
  else fit();
}

/**
 * Countries all around the world would make the map too small to be read: the
 * first view is better, as long as it shows at least half of them.
 */
function viewOfAll(found: Place[]): ZoomTransform {
  const home = homeView();
  const closest = viewOf(
    frameOfAll(found.map(({ frame }) => frame)),
    RESULTS_SCALE,
  );
  if (closest.k >= home.k) return closest;
  const [x, y] = home.invert([0, 0]);
  const inSight = {
    x,
    y,
    width: size.width / home.k,
    height: size.height / home.k,
  };
  return holdsMost(inSight, found) ? home : closest;
}

const isOver = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

// Events

function placeAt({ target }: Event): Place | null {
  if (!(target instanceof Element)) return null;
  const pin = target.closest<HTMLElement>("[data-code]");
  return (
    placeOf.get(pin?.dataset.code ?? target.id.replace("map-", "")) ?? null
  );
}

// A double tap would first choose a country, then close it.
select(surface).call(zoom).on("dblclick.zoom", null);
// At the end of the zoom, d3 leaves the wheel to the page.
surface.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
  },
  { passive: false },
);
surface.addEventListener("click", (event) => {
  const place = placeAt(event);
  choose(place === chosen ? null : place);
});
for (const area of [surface, one("rows")]) {
  area.addEventListener("pointerover", (event) => {
    if (event.pointerType === "mouse") hover(placeAt(event));
  });
  area.addEventListener("pointerleave", () => {
    hover(null);
  });
}
one("rows").addEventListener("focusin", (event) => {
  hover(placeAt(event));
});
one("rows").addEventListener("focusout", () => {
  hover(null);
});
one("zoom-in").addEventListener("click", () => {
  zoomBy(1.8);
});
one("zoom-out").addEventListener("click", () => {
  zoomBy(1 / 1.8);
});
one("show-world").addEventListener("click", () => {
  show(() => viewOf(WORLD, LARGEST_SCALE), true);
});
one("close-preview").addEventListener("click", () => {
  choose(null);
});
document.addEventListener("keydown", (event) => {
  // Escape first closes an open window.
  if (event.key === "Escape" && !document.querySelector("dialog[open]")) {
    choose(null);
  }
});

followSize();
onShow(showOnly);
const kept = readKept<MapView>("map");
if (kept) restoreView(kept);
keepOnLeave("map", readView);
new ResizeObserver(followSize).observe(surface);
// Its size depends on the country, the screen and the size of the text.
new ResizeObserver(() => {
  const isCovered =
    preview.checkVisibility() &&
    isOver(preview.getBoundingClientRect(), controls.getBoundingClientRect());
  controls.toggleAttribute("data-covered", isCovered);
}).observe(preview);
// From now on, the names replace the symbols of the page without script.
page.toggleAttribute("data-map-ready", true);
measureNames();
// Measured again only when the font was late.
if (document.fonts.status !== "loaded") {
  void document.fonts.ready.then(measureNames);
}
