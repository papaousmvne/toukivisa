// This form lets the worker leave out the unused parts of Zod.
import * as z from "zod";
import { CountryCode } from "./country-code";

/** What a country page sends, once per visit for each event. */
export const CountryEvent = z.strictObject({
  countryCode: CountryCode,
  event: z.enum(["visit", "outbound_click"]),
});

export type VisitEvent = z.infer<typeof CountryEvent>["event"];
