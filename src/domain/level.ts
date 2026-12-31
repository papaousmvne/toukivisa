import type { Regime } from "./regime";

/** From the easiest to the hardest. */
export const LEVELS = [
  "easy",
  "simple",
  "needs_preparation",
  "difficult",
  "impossible",
] as const;

export type Level = (typeof LEVELS)[number];

const LEVEL_BY_REGIME: Record<Regime, Level> = {
  visa_free: "easy",
  visa_on_arrival: "simple",
  online_authorization: "simple",
  e_visa: "needs_preparation",
  embassy_visa: "difficult",
  entry_refused: "impossible",
};

export function levelOf(regime: Regime): Level {
  return LEVEL_BY_REGIME[regime];
}
