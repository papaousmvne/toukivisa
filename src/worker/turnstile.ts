import * as z from "zod";
import { TURNSTILE_ACTION } from "../domain/report";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TIMEOUT_MS = 5000;

const Verdict = z.object({
  success: z.boolean(),
  // Missing with the test keys of Cloudflare.
  action: z.string().default(TURNSTILE_ACTION),
  "error-codes": z.array(z.string()).default([]),
});

/** Errors on our side or theirs: the visitor did nothing wrong. */
const SERVICE_ERRORS = [
  "missing-input-secret",
  "invalid-input-secret",
  "internal-error",
];

/** Throws when Turnstile cannot answer. */
export async function isHuman(token: string, secret: string): Promise<boolean> {
  const response = await fetch(VERIFY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret, response: token }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const verdict = Verdict.parse(await response.json());
  const failure = verdict["error-codes"].find((code) =>
    SERVICE_ERRORS.includes(code),
  );
  if (failure) throw new Error(`Turnstile: ${failure}`);
  return verdict.success && verdict.action === TURNSTILE_ACTION;
}
