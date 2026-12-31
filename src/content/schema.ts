import { z } from "zod";
import { REGIMES } from "../domain/regime";

const text = z.string().trim().min(1);
const httpsUrl = z.url({ protocol: /^https$/ });

/** UTC calendar date (YYYY-MM-DD) that is not in the future. */
const pastDate = z.iso
  .date()
  .refine((date) => date <= new Date().toISOString().slice(0, 10), {
    error: "A date cannot be in the future",
  });

const Item = z.strictObject({
  title: text,
  detail: text.optional(),
  url: httpsUrl.optional(),
});

const Source = z.strictObject({
  title: text,
  publisher: text,
  url: httpsUrl,
  official: z.boolean(),
  pageDate: pastDate.nullable(),
  accessedOn: pastDate,
});

/** In a sheet, null means that the source does not give the information. */
export const CountrySheet = z
  .strictObject({
    code: z.string().regex(/^[A-Z]{2}$/),
    regime: z.enum(REGIMES),
    // Only used by the duration filter: one month counts as 30 days.
    durationDays: z.int().positive().nullable(),
    durationText: text.nullable(),
    cost: z
      .strictObject({
        amount: z.number().nonnegative(),
        currency: z.string().regex(/^[A-Z]{3}$/),
      })
      .nullable(),
    processingTime: text.nullable(),
    passportValidity: text.nullable(),
    steps: z.array(Item),
    documents: z.array(Item),
    health: z.array(text),
    // The reason for the doubt, displayed as is.
    toConfirm: text.nullable(),
    sources: z.array(Source).min(1),
    verifiedOn: pastDate,
  })
  .refine((sheet) => sheet.sources.some((source) => source.official), {
    error: "A verified sheet needs at least one official source",
    path: ["sources"],
  });
