import { z } from "zod";
import reference from "../../data/reference.json";
import { utcToday } from "../domain/confidence";
import { REGIMES } from "../domain/regime";
import { REGIONS } from "../domain/region";

const text = z.string().trim().min(1);
const httpsUrl = z.url({ protocol: /^https$/ });

/** UTC calendar date (YYYY-MM-DD) that is not in the future. */
const pastDate = z.iso.date().refine((date) => date <= utcToday(), {
  error: "A date cannot be in the future",
});

const Item = z.strictObject({
  title: text,
  detail: text.optional(),
  url: httpsUrl.optional(),
});

/** A checked box is remembered by its title, which must be the only one. */
const ItemList = z
  .array(Item)
  .refine(
    (items) => new Set(items.map(({ title }) => title)).size === items.length,
    { error: "Two items of a list cannot have the same title" },
  );

const Source = z.strictObject({
  title: text,
  publisher: text,
  url: httpsUrl,
  official: z.boolean(),
  pageDate: pastDate.nullable(),
  accessedOn: pastDate,
});

const CountryCode = z
  .string()
  .refine((code) => Object.hasOwn(reference, code), {
    error: "Unknown country code, see data/reference.json",
  });

export const ImportedRule = z.strictObject({
  regime: z.enum(REGIMES),
  // Only used by the duration filter: one month counts as 30 days.
  durationDays: z.int().positive().nullable(),
  durationText: text.nullable(),
});

/** In a sheet, null means that the source does not give the information. */
export const CountrySheet = z
  .strictObject({
    code: CountryCode,
    // One sentence for the banner: what the traveller has to do.
    summary: text,
    ...ImportedRule.shape,
    cost: z
      .strictObject({
        amount: z.number().nonnegative(),
        currency: z.string().regex(/^[A-Z]{3}$/),
      })
      .nullable(),
    processingTime: text.nullable(),
    steps: ItemList,
    documents: ItemList,
    health: z.array(text),
    // The reason for the doubt, displayed as is.
    toConfirm: text.nullable(),
    sources: z.array(Source).min(1),
    verifiedOn: pastDate,
  })
  .refine((sheet) => sheet.sources.some((source) => source.official), {
    error: "A verified sheet needs at least one official source",
    path: ["sources"],
  })
  .refine(
    (sheet) =>
      sheet.sources.every(({ accessedOn }) => accessedOn === sheet.verifiedOn),
    {
      error: "All the sources must be read on the day of the verification",
      path: ["verifiedOn"],
    },
  );

export const CountryReference = z.strictObject({
  name: text,
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  region: z.enum(REGIONS),
  /** Its outline on the map: the ISO number, which Kosovo does not have. */
  outlineId: z.union([z.string().regex(/^\d{3}$/), z.literal("Kosovo")]),
  synonyms: z.array(text),
});

/** A disputed territory: shown on the map, without any visa rule. */
export const Territory = z.strictObject({ name: text, notice: text });

export const WikipediaImport = z.strictObject({
  source: z.strictObject({
    title: text,
    url: httpsUrl,
    license: z.literal("CC BY-SA 4.0"),
    licenseUrl: httpsUrl,
    revision: z.int().positive(),
    revisedOn: pastDate,
    importedOn: pastDate,
  }),
  rules: z.record(CountryCode, ImportedRule),
  anomalies: z.array(
    z.strictObject({ name: text, code: CountryCode.nullable(), reason: text }),
  ),
});
