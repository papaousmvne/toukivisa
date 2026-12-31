import type { Regime } from "./regime";

export type Level =
  "easy" | "simple" | "needs_preparation" | "difficult" | "impossible";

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
