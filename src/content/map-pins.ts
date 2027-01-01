/** A country on the map, in map units, except the size of its label. */
export type Pin = {
  x: number;
  y: number;
  /** The distance to its closest border. Zero for a country without outline. */
  room: number;
  /** The width of its main land. Zero for a country without outline. */
  span: number;
  /** In pixels. */
  labelWidth: number;
  /** In pixels. */
  labelHeight: number;
};

export type PinLook = "label" | "symbol";

/** In pixels, from the corner of the map. */
export type Box = { left: number; top: number; right: number; bottom: number };

// In pixels: a symbol of 12 px, and some air around it or around a label.
const SYMBOL_RADIUS = 7;
const SYMBOL_SPACE = 8;
const LABEL_MARGIN = 3;

// Without an outline, only the scale tells if there is enough to see around.
const SMALL_SYMBOL_SCALE = 0.25;
const SMALL_LABEL_SCALE = 1;
/** In map units. A narrower country could never hold its name. */
const TINY_SPAN = 30;

const isApart = (a: Box, b: Box) =>
  a.right <= b.left ||
  b.right <= a.left ||
  a.bottom <= b.top ||
  b.bottom <= a.top;

/**
 * Chooses which countries have a name or a symbol at this scale, in pixels per
 * map unit. The widest ones come first, and nothing covers anything else. It
 * does not depend on the place of the map: names stay still while it moves.
 */
export function placePins<T extends Pin>(
  pins: readonly T[],
  scale: number,
  { chosen, taken = [] }: { chosen?: T | null; taken?: Box[] } = {},
): Map<T, PinLook> {
  const boxes = [...taken];
  const looks = new Map<T, PinLook>();

  const place = (pin: T, look: PinLook): boolean => {
    const isLabel = look === "label";
    const halfWidth = isLabel
      ? pin.labelWidth / 2 + LABEL_MARGIN
      : SYMBOL_SPACE;
    const halfHeight = isLabel
      ? pin.labelHeight / 2 + LABEL_MARGIN
      : SYMBOL_SPACE;
    const box = {
      left: pin.x * scale - halfWidth,
      right: pin.x * scale + halfWidth,
      top: pin.y * scale - halfHeight,
      bottom: pin.y * scale + halfHeight,
    };
    if (!boxes.every((other) => isApart(box, other))) return false;
    boxes.push(box);
    looks.set(pin, look);
    return true;
  };

  if (chosen && !place(chosen, "label")) looks.set(chosen, "label");
  for (const pin of pins.toSorted((a, b) => b.span - a.span)) {
    if (pin === chosen) continue;
    const isSmall = pin.span === 0;
    const isNamed =
      pin.span < TINY_SPAN
        ? scale > SMALL_LABEL_SCALE
        : pin.span * scale > pin.labelWidth;
    if (isNamed && place(pin, "label")) continue;
    const isSeen = isSmall
      ? scale > SMALL_SYMBOL_SCALE
      : pin.room * scale >= SYMBOL_RADIUS;
    if (isSeen) place(pin, "symbol");
  }
  return looks;
}
