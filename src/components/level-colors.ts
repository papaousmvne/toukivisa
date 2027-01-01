import type { Level } from "../domain/level";

/** Text colors, readable on the background of the page in both themes. */
export const LEVEL_TEXT_COLORS: Record<Level, string> = {
  easy: "text-easy",
  simple: "text-simple",
  needs_preparation: "text-needs-preparation",
  difficult: "text-difficult",
  impossible: "text-impossible",
};

/** A filter: outlined at rest, filled once chosen. */
export const LEVEL_CHIP_COLORS: Record<Level, string> = {
  easy: "border-easy text-easy has-checked:bg-easy",
  simple: "border-simple text-simple has-checked:bg-simple",
  needs_preparation:
    "border-needs-preparation text-needs-preparation has-checked:bg-needs-preparation",
  difficult: "border-difficult text-difficult has-checked:bg-difficult",
  impossible: "border-impossible text-impossible has-checked:bg-impossible",
};
