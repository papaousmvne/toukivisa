import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { LEVEL_LABELS } from "../content/labels";
import { SHARE_IMAGE_SIZE, type Share } from "../content/share";
import { LEVEL_SHAPES } from "./level-shapes";

// On a Mac, the default text engine ignores the font file.
process.env["PANGOCAIRO_BACKEND"] = "fontconfig";
// Both are read from the root of the project, where the build runs.
const css = readFileSync(resolve("src/styles/global.css"), "utf8");
const FONT_FILE = resolve("src/assets/overpass/Overpass.ttf");

const MARGIN = 80;
const TEXT_WIDTH = SHARE_IMAGE_SIZE.width - 2 * MARGIN;
const NAME_TOP = 150;
const NAME_HEIGHT = 220;
/** From the largest: a long name takes a smaller one. */
const NAME_SIZES = [112, 92, 76];
/** On one line: a second one would cover the text below. */
const RULE_SIZES = [44, 36, 30];

/** Draws the preview of a shared country, as a PNG file. */
export async function drawShareImage(
  name: string,
  { level, rule, caveat }: Pick<Share, "level" | "rule" | "caveat">,
): Promise<Buffer> {
  const [brand, title, levelName, ruleText, caveatText] = await Promise.all([
    drawLine("Toukivisa", 38, 800),
    drawFitting(
      NAME_SIZES,
      () => NAME_HEIGHT,
      (size) => drawText(name, size, 800),
    ),
    drawLine(LEVEL_LABELS[level], 56, 800),
    drawFitting(
      RULE_SIZES,
      (size) => 1.5 * size,
      (size) => drawLine(rule, size, 600),
    ),
    drawLine(caveat, 34, 600),
  ]);
  const shape = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 16 16" fill="#ffffff"><path d="${LEVEL_SHAPES[level]}"/></svg>`,
  );
  return sharp({
    create: { ...SHARE_IMAGE_SIZE, channels: 3, background: bannerOf(level) },
  })
    .composite([
      { input: brand.data, left: MARGIN, top: 55 },
      { input: title.data, left: MARGIN, top: NAME_TOP },
      { input: shape, left: MARGIN, top: 400 },
      { input: levelName.data, left: MARGIN + 68, top: 388 },
      { input: ruleText.data, left: MARGIN, top: 472 },
      { input: caveatText.data, left: MARGIN, top: 540 },
    ])
    .png({ palette: true })
    .toBuffer();
}

function bannerOf(level: string): string {
  const variable = `--banner-${level.replaceAll("_", "-")}`;
  const color = new RegExp(`${variable}: (#[0-9a-f]{6});`).exec(css)?.[1];
  if (!color) throw new Error(`Unknown color: ${variable}`);
  return color;
}

/** The largest size that fits. The build stops when there is none. */
async function drawFitting(
  sizes: number[],
  maxHeight: (size: number) => number,
  draw: (size: number) => ReturnType<typeof drawText>,
) {
  for (const size of sizes) {
    const text = await draw(size);
    const { width, height } = text.info;
    if (width <= TEXT_WIDTH && height <= maxHeight(size)) return text;
  }
  throw new Error("A text is too long for its sharing image");
}

/**
 * The image of a text is cut around its letters. An invisible end, with an
 * accent and a descender, gives the same height to every line.
 */
function drawLine(text: string, size: number, weight: number) {
  return drawText(text, size, weight, '<span alpha="1">Àp</span>');
}

function drawText(text: string, size: number, weight: number, end = "") {
  const escaped = text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  return sharp({
    text: {
      text: `<span foreground="white" weight="${weight}">${escaped}${end}</span>`,
      font: `Overpass ${size}`,
      fontfile: FONT_FILE,
      width: TEXT_WIDTH,
      // One point is one pixel.
      dpi: 72,
      rgba: true,
    },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
}
