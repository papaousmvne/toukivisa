// This form lets the worker leave out the unused parts of Zod.
import * as z from "zod";
import { MAX_MESSAGE_LENGTH } from "../domain/report";
import { CountryCode } from "./country-code";

/** What the form sends, checked again by the worker. */
export const Report = z.strictObject({
  countryCode: CountryCode,
  message: z
    .string()
    .trim()
    .min(1)
    .max(MAX_MESSAGE_LENGTH)
    // The lead reads the messages in a terminal: nothing that could rewrite a
    // line there, or change the direction of the text around it.
    .regex(/^(?:[^\p{Cc}\u202A-\u202E\u2066-\u2069]|\r\n|[\n\t])*$/u),
  /** Proof from Turnstile that the sender is not a robot. */
  turnstileToken: z.string().min(1).max(2048),
});
