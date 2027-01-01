import { describe, expect, it } from "vitest";
import { NO_FILTERS } from "../domain/filters";
import { addressOf, parseCriteria, type Criteria } from "./list-address";

const parse = (search: string) => parseCriteria(new URLSearchParams(search));
const all: Criteria = { ...NO_FILTERS, query: "" };
const chosen: Criteria = {
  query: "côte d",
  levels: ["easy", "needs_preparation"],
  regions: ["africa", "middle_east"],
  minimumDays: 30,
  verifiedOnly: true,
};

describe("the address of the list", () => {
  it("is short and in French", () => {
    expect(addressOf({ ...chosen, query: "dubai" })).toBe(
      "/?q=dubai&niveau=facile,a-preparer&region=afrique,moyen-orient&duree=30&verifie=oui",
    );
  });

  it("is the home page when nothing is chosen", () => {
    expect(addressOf(all)).toBe("/");
    expect(parse("")).toEqual(all);
  });

  it("gives back what was chosen", () => {
    expect(parse(addressOf(chosen).slice(1))).toEqual(chosen);
  });

  it("reads the repeated values of a form", () => {
    expect(parse("niveau=facile&niveau=simple&duree=").levels).toEqual([
      "easy",
      "simple",
    ]);
  });

  it("ignores unknown values", () => {
    expect(
      parse("niveau=dur,constructor&region=lune&duree=31&verifie=1&x=2"),
    ).toEqual(all);
  });
});
