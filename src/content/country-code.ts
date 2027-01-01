import * as z from "zod";
import reference from "../../data/reference.json";

export const CountryCode = z
  .string()
  .refine((code) => Object.hasOwn(reference, code), {
    error: "Unknown country code, see data/reference.json",
  });
