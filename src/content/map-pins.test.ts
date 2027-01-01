import { describe, expect, it } from "vitest";
import { placePins, type Pin } from "./map-pins";

const pin = (changes: Partial<Pin> = {}): Pin => ({
  x: 1000,
  y: 1000,
  room: 40,
  span: 200,
  labelWidth: 100,
  labelHeight: 28,
  ...changes,
});
const island = (changes: Partial<Pin> = {}) =>
  pin({ room: 0, span: 0, ...changes });

describe("the pins of the map", () => {
  it("names a country once its name fits in its width", () => {
    const country = pin();

    expect(placePins([country], 0.49).get(country)).toBe("symbol");
    expect(placePins([country], 0.51).get(country)).toBe("label");
  });

  it("hides a symbol wider than its country", () => {
    const country = pin();

    expect(placePins([country], 0.17).has(country)).toBe(false);
    expect(placePins([country], 0.18).get(country)).toBe("symbol");
  });

  it("shows a small country, then its name, as the map grows", () => {
    const country = island();

    expect(placePins([country], 0.2).has(country)).toBe(false);
    expect(placePins([country], 0.36).get(country)).toBe("symbol");
    expect(placePins([country], 1.1).get(country)).toBe("label");
  });

  it("names a tiny country, too narrow for its name, as an island", () => {
    const country = pin({ span: 17, room: 2 });

    expect(placePins([country], 0.9).has(country)).toBe(false);
    expect(placePins([country], 1.1).get(country)).toBe("label");
  });

  it("gives the room to the widest country", () => {
    const small = island({ x: 1010 });
    const wide = pin();
    const looks = placePins([small, wide], 0.3);

    expect(looks.get(wide)).toBe("symbol");
    expect(looks.has(small)).toBe(false);
  });

  it("keeps the symbol when only the name has no room", () => {
    const wide = pin({ span: 400 });
    const next = pin({ x: 1100 });
    const looks = placePins([wide, next], 0.6);

    expect(looks.get(wide)).toBe("label");
    expect(looks.has(next)).toBe(false);
    expect(placePins([wide, { ...next, x: 1130 }], 0.6).size).toBe(2);
  });

  it("always names the chosen country, before the others", () => {
    const chosen = island();
    const wide = pin();
    const looks = placePins([wide, chosen], 0.1, { chosen });

    expect(looks.get(chosen)).toBe("label");
    expect(placePins([wide, chosen], 0.6, { chosen }).has(wide)).toBe(false);
  });

  it("leaves free what is already taken", () => {
    const country = pin();
    const taken = [{ left: 290, right: 310, top: 290, bottom: 310 }];

    expect(placePins([country], 0.3, { taken }).size).toBe(0);
  });
});
