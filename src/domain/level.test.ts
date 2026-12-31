import { describe, expect, it } from "vitest";
import { levelOf } from "./level";
import { REGIMES, type Regime } from "./regime";

const EXPECTED_LEVELS: Record<Regime, string> = {
  visa_free: "easy",
  visa_on_arrival: "simple",
  online_authorization: "simple",
  e_visa: "needs_preparation",
  embassy_visa: "difficult",
  entry_refused: "impossible",
};

const cases = REGIMES.map((regime) => ({
  regime,
  level: EXPECTED_LEVELS[regime],
}));

describe("levelOf", () => {
  it.each(cases)("maps $regime to $level", ({ regime, level }) => {
    expect(levelOf(regime)).toBe(level);
  });
});
