import type { Level } from "../domain/level";

/** One shape per level, in a square of 16 units: color is never alone. */
export const LEVEL_SHAPES: Record<Level, string> = {
  easy: "M8 1.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0 -13Z",
  simple: "M8 0.5L15.5 8L8 15.5L0.5 8Z",
  needs_preparation: "M8 1.5L15.5 14.5H0.5Z",
  difficult: "M2 2H14V14H2Z",
  impossible:
    "M3.2 1L8 5.8L12.8 1L15 3.2L10.2 8L15 12.8L12.8 15L8 10.2L3.2 15L1 12.8L5.8 8L1 3.2Z",
};
