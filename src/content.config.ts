import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { CountrySheet } from "./content/schema";

const countries = defineCollection({
  loader: glob({ base: "./data/countries", pattern: "*.json" }),
  schema: CountrySheet,
});

export const collections = { countries };
