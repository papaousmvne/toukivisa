import type { Level } from "../domain/level";

/** Text colors, readable on the background of the page in both themes. */
export const LEVEL_TEXT_COLORS: Record<Level, string> = {
  easy: "text-easy",
  simple: "text-simple",
  needs_preparation: "text-needs-preparation",
  difficult: "text-difficult",
  impossible: "text-impossible",
};
