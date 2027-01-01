import { describe, expect, it } from "vitest";
import reference from "../../data/reference.json";
import { searchCountries } from "../domain/search";
import {
  pickSuggestions,
  SUGGESTED_CITIES,
  SUGGESTED_COUNTRIES,
} from "./suggestions";

const countries = Object.values(reference);

describe("suggestions", () => {
  it.each(SUGGESTED_COUNTRIES)("%s is the name of a country", (name) => {
    expect(countries.map((country) => country.name)).toContain(name);
  });

  it.each(SUGGESTED_CITIES)("%s leads to its country", (city) => {
    expect(searchCountries(countries, city)[0]?.synonym).toBe(city);
  });

  it("gives one country and two different cities", () => {
    expect(pickSuggestions(() => 0)).toEqual(["Maroc", "Dubaï", "Londres"]);
    expect(pickSuggestions(() => 0.999)).toEqual(["Chine", "Tokyo", "Milan"]);
  });
});
