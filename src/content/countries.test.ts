import { describe, expect, it } from "vitest";
import { CountrySheet } from "./schema";

const files = import.meta.glob<{ code: string }>(
  "../../data/countries/*.json",
  { eager: true, import: "default" },
);

const cases = Object.entries(files).map(([path, sheet]) => ({
  file: path.split("/").at(-1),
  sheet,
}));

describe("country sheets", () => {
  it("are found", () => {
    expect(cases).not.toHaveLength(0);
  });

  it.each(cases)("$file is valid", ({ sheet }) => {
    expect(CountrySheet.safeParse(sheet).error).toBeUndefined();
  });

  it.each(cases)("$file is named after its country code", ({ file, sheet }) => {
    expect(file).toBe(`${sheet.code.toLowerCase()}.json`);
  });
});
