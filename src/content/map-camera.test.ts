import { describe, expect, it } from "vitest";
import { fitFrame, frameAround, frameOfAll, holdsMost } from "./map-camera";

const phone = { width: 360, height: 320 };
const scales: [number, number] = [0.1, 2];

describe("the camera of the map", () => {
  it("fits a frame in the smallest side of the screen", () => {
    const frame = { x: 100, y: 200, width: 400, height: 100 };

    expect(fitFrame(frame, phone, scales)).toEqual({
      x: 300,
      y: 250,
      scale: 0.75,
    });
    expect(fitFrame({ ...frame, height: 1040 }, phone, scales).scale).toBe(
      0.25,
    );
  });

  it("keeps the scale readable", () => {
    const frame = { x: 0, y: 0, width: 10, height: 10 };

    expect(fitFrame(frame, phone, scales).scale).toBe(2);
    expect(fitFrame({ ...frame, width: 9000 }, phone, scales).scale).toBe(0.1);
  });

  it("still shows something when nothing is left of the screen", () => {
    const frame = { x: 0, y: 0, width: 100, height: 100 };

    expect(fitFrame(frame, { width: 360, height: 20 }, scales).scale).toBe(0.6);
  });

  it("shows more around an island than around a small country", () => {
    const island = { x: 500, y: 500, width: 0, height: 0 };
    const country = { x: 500, y: 500, width: 10, height: 10 };

    expect(frameAround(island).width).toBe(300);
    expect(frameAround(country).width).toBe(122);
    expect(frameAround({ ...country, width: 100 }).width).toBe(360);
  });

  it("frames several countries together", () => {
    const frame = frameOfAll([
      { x: 100, y: 100, width: 50, height: 50 },
      { x: 300, y: 200, width: 0, height: 0 },
    ]);

    expect(frame).toEqual({ x: 44, y: 44, width: 312, height: 212 });
  });

  it("tells if most countries are in sight", () => {
    const frame = { x: 0, y: 0, width: 100, height: 100 };
    const inside = { x: 50, y: 50 };
    const outside = { x: 50, y: 150 };

    expect(holdsMost(frame, [inside, outside])).toBe(true);
    expect(holdsMost(frame, [inside, outside, outside])).toBe(false);
  });
});
