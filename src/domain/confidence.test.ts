import { afterEach, describe, expect, it, vi } from "vitest";
import {
  confidence,
  confidenceOverTime,
  currentConfidence,
  utcToday,
} from "./confidence";

const sheet = { verifiedOn: "2026-01-01", toConfirm: null };

describe("confidence", () => {
  it("is unverified without a sheet", () => {
    expect(confidence(null, "2026-01-01")).toBe("unverified");
  });

  it.each([
    ["0 days", "2026-01-01"],
    ["90 days", "2026-04-01"],
  ])("is verified after %s", (_age, today) => {
    expect(confidence(sheet, today)).toBe("verified");
  });

  it("must be confirmed after 91 days", () => {
    expect(confidence(sheet, "2026-04-02")).toBe("to_confirm");
  });

  it("must be confirmed when the sheet gives a reason", () => {
    const doubtful = { ...sheet, toConfirm: "Deux sources se contredisent." };

    expect(confidence(doubtful, "2026-01-01")).toBe("to_confirm");
  });

  it("must be confirmed when the verification date is in the future", () => {
    expect(confidence(sheet, "2025-12-31")).toBe("to_confirm");
  });

  it("must be confirmed when a date is invalid", () => {
    const invalid = { ...sheet, verifiedOn: "not a date" };

    expect(confidence(invalid, "2026-01-01")).toBe("to_confirm");
    expect(confidence(sheet, "not a date")).toBe("to_confirm");
  });
});

describe("utcToday", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("changes at midnight in Dakar, whatever the local time", () => {
    vi.useFakeTimers();
    vi.setSystemTime("2026-06-30T23:59:59Z");
    expect(utcToday()).toBe("2026-06-30");

    vi.setSystemTime("2026-07-01T01:00:00+02:00");
    expect(utcToday()).toBe("2026-06-30");
  });
});

describe("confidenceOverTime", () => {
  it("announces the downgrade of a fresh sheet", () => {
    expect(confidenceOverTime(sheet, "2026-04-01")).toEqual({
      confidence: "verified",
      expiry: { verifiedOn: "2026-01-01", confidence: "to_confirm" },
    });
  });

  it("announces nothing after 91 days, nor without a sheet", () => {
    expect(confidenceOverTime(sheet, "2026-04-02").expiry).toBeNull();
    expect(confidenceOverTime(null, "2026-04-01").expiry).toBeNull();
  });
});

describe("currentConfidence", () => {
  it.each([
    ["verified", "2026-04-01", "verified"],
    ["verified", "2026-04-02", "to_confirm"],
    ["to_confirm", "2026-04-01", "to_confirm"],
  ] as const)("turns %s on %s into %s", (built, today, expected) => {
    expect(currentConfidence(built, "2026-01-01", today)).toBe(expected);
  });

  it("does not change a country without a sheet", () => {
    expect(currentConfidence("unverified", null, "2026-04-02")).toBe(
      "unverified",
    );
  });
});
