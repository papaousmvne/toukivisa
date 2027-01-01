/** A part of the map, in map units. */
export type Frame = { x: number; y: number; width: number; height: number };

/** What is in the middle of the screen, in pixels per map unit. */
export type Camera = { x: number; y: number; scale: number };

// Around a country, and more around an island: the closest coast helps.
const AROUND = 56;
const AROUND_ISLAND = 150;
/** In pixels, on both sides together. */
const MARGIN = 60;

export function frameAround({ x, y, width, height }: Frame): Frame {
  const margin = width ? Math.max(AROUND, width * 1.3) : AROUND_ISLAND;
  return {
    x: x - margin,
    y: y - margin,
    width: width + 2 * margin,
    height: height + 2 * margin,
  };
}

export function frameOfAll(frames: Frame[]): Frame {
  const x = Math.min(...frames.map((frame) => frame.x)) - AROUND;
  const y = Math.min(...frames.map((frame) => frame.y)) - AROUND;
  const right = Math.max(...frames.map((frame) => frame.x + frame.width));
  const bottom = Math.max(...frames.map((frame) => frame.y + frame.height));
  return { x, y, width: right + AROUND - x, height: bottom + AROUND - y };
}

/** Shows a whole frame in a screen in pixels, as large as the scales allow. */
export function fitFrame(
  frame: Frame,
  screen: { width: number; height: number },
  [smallest, largest]: [number, number],
): Camera {
  const scale = Math.min(
    largest,
    (screen.width - MARGIN) / frame.width,
    Math.max(MARGIN, screen.height - MARGIN) / frame.height,
  );
  return {
    x: frame.x + frame.width / 2,
    y: frame.y + frame.height / 2,
    scale: Math.max(smallest, scale),
  };
}

/** True when at least half of the points are in the frame. */
export function holdsMost(
  frame: Frame,
  points: { x: number; y: number }[],
): boolean {
  const inside = points.filter(
    ({ x, y }) =>
      x > frame.x &&
      x < frame.x + frame.width &&
      y > frame.y &&
      y < frame.y + frame.height,
  );
  return inside.length * 2 >= points.length;
}
