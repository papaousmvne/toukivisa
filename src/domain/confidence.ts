const DAY_MS = 86_400_000;
const VALIDITY_DAYS = 90;

export type Confidence = "verified" | "to_confirm" | "unverified";

/**
 * Both dates are UTC calendar dates (YYYY-MM-DD), which is also Dakar time.
 * A visitor's local date could be a day behind and downgrade a fresh sheet.
 */
export function confidence(
  sheet: { verifiedOn: string; toConfirm: string | null } | null,
  today: string,
): Confidence {
  if (!sheet) return "unverified";

  const age = (Date.parse(today) - Date.parse(sheet.verifiedOn)) / DAY_MS;
  // An invalid date gives NaN, which fails both comparisons.
  const isFresh = age >= 0 && age <= VALIDITY_DAYS;

  return isFresh && sheet.toConfirm === null ? "verified" : "to_confirm";
}
