import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { SHARE_IMAGE_SIZE } from "../content/share";
import { drawShareImage } from "./share-image";

const share = {
  level: "easy" as const,
  rule: "Sans visa, 3 mois",
  caveat: "Non vérifié",
};

describe("drawShareImage", () => {
  it("draws on the color of the level, at the expected size", async () => {
    const image = sharp(await drawShareImage("Maroc", share));
    const { width, height } = await image.metadata();
    const [red, green, blue] = await image.removeAlpha().raw().toBuffer();

    expect({ width, height }).toEqual(SHARE_IMAGE_SIZE);
    expect([red, green, blue]).toEqual([0x5b, 0x2a, 0x86]);
  });

  it("makes room for a long rule", async () => {
    const rule = "Visa à l'arrivée, 90 jours sur toute période de 180 jours";

    await expect(
      drawShareImage("Maroc", { ...share, rule }),
    ).resolves.toBeInstanceOf(Buffer);
  });

  it("refuses a text that would cover another", async () => {
    await expect(
      drawShareImage("Maroc", { ...share, rule: "Visa ".repeat(40) }),
    ).rejects.toThrow("too long");
  });
});
