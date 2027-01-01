import { describe, expect, it } from "vitest";
import { CountrySheet } from "./schema";

const source = {
  title: "Visa rules",
  publisher: "Ministry",
  url: "https://example.org/visa",
  official: true,
  pageDate: null,
  accessedOn: "2026-01-01",
};

const validSheet = {
  code: "GB",
  regime: "embassy_visa",
  summary: "Vous demandez le visa avant de partir.",
  durationDays: null,
  durationText: null,
  cost: null,
  processingTime: null,
  steps: [{ title: "Remplir la demande" }],
  documents: [{ title: "Passeport", detail: "Valable pendant le séjour." }],
  health: [],
  toConfirm: null,
  sources: [source],
  verifiedOn: "2026-01-01",
};

describe("CountrySheet", () => {
  it("accepts a sheet whose unknown values are null", () => {
    expect(CountrySheet.safeParse(validSheet).error).toBeUndefined();
  });

  it.each([
    ["no source", { sources: [] }, "sources"],
    [
      "no official source",
      { sources: [{ ...source, official: false }] },
      "sources",
    ],
    ["an impossible date", { verifiedOn: "2026-02-30" }, "verifiedOn"],
    ["a future verification", { verifiedOn: "2999-01-01" }, "verifiedOn"],
    [
      "a future access date",
      { sources: [{ ...source, accessedOn: "2999-01-01" }] },
      "sources.0.accessedOn",
    ],
    [
      "a source read before the verification",
      { sources: [source, { ...source, accessedOn: "2025-12-31" }] },
      "verifiedOn",
    ],
    [
      "a source without HTTPS",
      { sources: [{ ...source, url: "http://example.org" }] },
      "sources.0.url",
    ],
    [
      "a step link without HTTPS",
      { steps: [{ title: "Payer", url: "http://example.org" }] },
      "steps.0.url",
    ],
    [
      "two steps with the same title",
      { steps: [{ title: "Payer" }, { title: "Payer" }] },
      "steps",
    ],
    ["an unknown regime", { regime: "unknown" }, "regime"],
    ["a malformed code", { code: "gbr" }, "code"],
    ["an unknown code", { code: "ZZ" }, "code"],
    ["a stored level", { level: "easy" }, ""],
    ["an empty summary", { summary: "" }, "summary"],
    ["a missing field", { cost: undefined }, "cost"],
    ["an empty doubt", { toConfirm: "" }, "toConfirm"],
    ["a blank doubt", { toConfirm: "  " }, "toConfirm"],
  ])("rejects %s", (_case, changes, path) => {
    const { error } = CountrySheet.safeParse({ ...validSheet, ...changes });

    expect(error?.issues[0]?.path.join(".")).toBe(path);
  });
});
