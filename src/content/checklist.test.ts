import { describe, expect, it } from "vitest";
import {
  checklistKey,
  describeProgress,
  itemKey,
  readChecked,
  writeChecked,
} from "./checklist";

describe("the progress of a checklist", () => {
  it.each([
    [0, 10, "0 sur 10 prêts"],
    [3, 10, "3 sur 10 prêts"],
    [0, 1, "0 sur 1 prêt"],
  ])("says %i of %i", (done, total, text) => {
    expect(describeProgress(done, total)).toBe(text);
  });
});

describe("the memory of a checklist", () => {
  // Visitors already have these in their browser.
  it("keeps its format", () => {
    expect(checklistKey("GB")).toBe("checklist:GB");
    expect(itemKey("steps", "Payer")).toBe("steps:Payer");
    expect(writeChecked(["steps:Payer"])).toBe('["steps:Payer"]');
  });

  it("gives the items that were checked", () => {
    const items = ["steps:Payer", "documents:Passeport"];

    expect(readChecked(writeChecked(items))).toEqual(new Set(items));
  });

  it.each([null, "", "{", "null", "3", '{"steps":1}', "[1,null]"])(
    "starts empty from %j",
    (saved) => {
      expect(readChecked(saved)).toEqual(new Set());
    },
  );
});
