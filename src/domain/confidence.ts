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

/** The confidence written when the page was built, as it is today. */
export function currentConfidence(
  built: Confidence,
  verifiedOn: string | null,
  today: string,
): Confidence {
  const isOutdated = verifiedOn === null || !isFresh(verifiedOn, today);
  return built === "verified" && isOutdated ? "to_confirm" : built;
}

export type ConfidenceOverTime = {
  confidence: Confidence;
  /** What a fresh sheet becomes after 90 days. Null when nothing expires. */
  expiry: { verifiedOn: string; confidence: Confidence } | null;
};

/** For pages built once and read later: the state now, then the next one. */
export function confidenceOverTime(
  sheet: { verifiedOn: string; toConfirm: string | null } | null,
  today: string,
): ConfidenceOverTime {
  return {
    confidence: confidence(sheet, today),
    expiry:
      sheet && isFresh(sheet.verifiedOn, today)
        ? { verifiedOn: sheet.verifiedOn, confidence: "to_confirm" }
        : null,
  };
}
