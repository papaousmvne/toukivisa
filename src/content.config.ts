import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import {
  CountryReference,
  CountrySheet,
  ImportedRule,
  Territory,
} from "./content/schema";

const countries = defineCollection({
  loader: glob({ base: "./data/countries", pattern: "*.json" }),
  schema: CountrySheet,
});

const reference = defineCollection({
  loader: file("data/reference.json"),
  schema: CountryReference,
});

const territories = defineCollection({
  loader: file("data/territories.json"),
  schema: Territory,
});

const importedRules = defineCollection({
  loader: file("data/import/wikipedia.json", {
    parser: (text) => JSON.parse(text).rules,
  }),
  schema: ImportedRule,
});

export const collections = {
  countries,
  reference,
  territories,
  importedRules,
};
