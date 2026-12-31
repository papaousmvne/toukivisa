const DAY_MS = 86_400_000;
const VALIDITY_DAYS = 90;

export type Confidence = "verified" | "to_confirm" | "unverified";

/** The date in Dakar, for the build as for the browser. */
export function utcToday(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * True for 90 days after the verification.
 * Both dates are UTC calendar dates (YYYY-MM-DD), which is also Dakar time.
 * A visitor's local date could be a day behind and downgrade a fresh sheet.
 */
export function isFresh(verifiedOn: string, today: string): boolean {
  const age = (Date.parse(today) - Date.parse(verifiedOn)) / DAY_MS;
  // An invalid date gives NaN, which fails both comparisons.
  return age >= 0 && age <= VALIDITY_DAYS;
}

export function confidence(
  sheet: { verifiedOn: string; toConfirm: string | null } | null,
  today: string,
): Confidence {
  if (!sheet) return "unverified";

  return isFresh(sheet.verifiedOn, today) && sheet.toConfirm === null
    ? "verified"
    : "to_confirm";
}
