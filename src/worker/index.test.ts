import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "./index";

const TODAY = "2027-01-02";
const MIGRATION = new URL(
  "../../migrations/0001_create_reports.sql",
  import.meta.url,
);
const report = {
  countryCode: "GB",
  message: "Le prix a changé.",
  turnstileToken: "token",
};

let database: DatabaseSync;
const limit = vi.fn();

/** The real table, with the same interface as D1. */
function environment() {
  const prepare = (query: string) => {
    let values: string[] = [];
    const statement = {
      bind: (...bound: string[]) => {
        values = bound;
        return statement;
      },
      run: async () => {
        const { changes } = database.prepare(query).run(...values);
        return { meta: { changes: Number(changes) } };
      },
    };
    return statement;
  };
  return {
    DB: { prepare },
    REPORT_LIMITER: { limit },
    TURNSTILE_SECRET_KEY: "secret",
  };
}

const answerOfTurnstile = (verdict: object) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(verdict)),
  );

function send(body: unknown, headers: Record<string, string> = {}) {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  const request = new Request("https://toukivisa.example/api/reports", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Content-Length": String(new TextEncoder().encode(text).length),
      "CF-Connecting-IP": "192.0.2.1",
      ...headers,
    },
    body: text,
  });
  return worker.fetch(request, environment());
}

const savedReports = () =>
  database
    .prepare("SELECT country_code, message, received_on FROM reports")
    .all()
    .map((row) => ({ ...row }));

function save(receivedOn: string) {
  database
    .prepare(
      "INSERT INTO reports (country_code, message, received_on) VALUES ('GB', 'Ancien', ?)",
    )
    .run(receivedOn);
}

beforeEach(() => {
  database = new DatabaseSync(":memory:");
  database.exec(readFileSync(MIGRATION, "utf8"));
  limit.mockReset().mockResolvedValue({ success: true });
  vi.useFakeTimers({ now: new Date(`${TODAY}T12:00:00Z`), toFake: ["Date"] });
  answerOfTurnstile({ success: true, action: "report" });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a report", () => {
  it("is saved with its day, and nothing about its sender", async () => {
    const response = await send(report);

    expect(response.status).toBe(201);
    expect(savedReports()).toEqual([
      {
        country_code: "GB",
        message: "Le prix a changé.",
        received_on: TODAY,
      },
    ]);
  });

  it.each(["one\ntwo", "one\ttwo", "سعر التأشيرة 👍🏾"])(
    "can contain %j",
    async (message) => {
      expect((await send({ ...report, message })).status).toBe(201);
    },
  );

  // The lead reads the messages in a terminal.
  it.each([
    ["a\u001b[2Jb", "a[2Jb"],
    ["true\rfalse", "truefalse"],
    ["a\u202eb", "ab"],
    ["a\u2066b", "ab"],
    ["one\r\ntwo", "one\ntwo"],
  ])("is saved without invisible characters: %j", async (message, saved) => {
    expect((await send({ ...report, message })).status).toBe(201);
    expect(savedReports()).toMatchObject([{ message: saved }]);
  });

  it("can be long, in any alphabet", async () => {
    const message = "语".repeat(2000);

    expect((await send({ ...report, message })).status).toBe(201);
  });

  it.each([
    ["an unknown country", { ...report, countryCode: "ZZ" }],
    ["a blank message", { ...report, message: " \n " }],
    ["a long message", { ...report, message: "a".repeat(2001) }],
    ["only invisible characters", { ...report, message: "\u001b\u202e" }],
    ["a missing token", { ...report, turnstileToken: undefined }],
    ["an unexpected field", { ...report, email: "a@example.org" }],
    ["a broken document", "{"],
  ])("is refused with %s", async (_case, body) => {
    const response = await send(body);

    expect(response.status).toBe(400);
    expect(response.headers.get("Content-Type")).toBe(
      "application/problem+json",
    );
    expect(savedReports()).toEqual([]);
  });

  it.each([
    ["another format", { "Content-Type": "text/plain" }],
    ["a huge body", { "Content-Length": "20001" }],
    ["an unreadable size", { "Content-Length": "many" }],
  ])("is refused with %s", async (_case, headers) => {
    expect((await send(report, headers)).status).toBe(400);
  });
});

describe("the protection against robots", () => {
  it("limits each sender, before asking Turnstile", async () => {
    limit.mockResolvedValue({ success: false });
    const response = await send(report);

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("60");
    expect(limit).toHaveBeenCalledExactlyOnceWith({ key: "192.0.2.1" });
    expect(fetch).not.toHaveBeenCalled();
  });

  // One connection can use every address that starts with the same 64 bits.
  it.each([
    ["2001:db8:1:2:3:4:5:6", "2001:db8:1:2"],
    ["2001:db8:1:2::9", "2001:db8:1:2"],
    ["2001:db8::1", "2001:db8:0:0"],
    ["2001:db8::5:0:0:1", "2001:db8:0:0"],
  ])("counts %s with its connection", async (address, key) => {
    await send(report, { "CF-Connecting-IP": address });

    expect(limit).toHaveBeenCalledExactlyOnceWith({ key });
  });

  it.each([
    ["a robot", { success: false, "error-codes": ["invalid-input-response"] }],
    [
      "a used token",
      { success: false, "error-codes": ["timeout-or-duplicate"] },
    ],
    ["a token of another form", { success: true, action: "login" }],
  ])("refuses %s", async (_case, verdict) => {
    answerOfTurnstile(verdict);

    expect((await send(report)).status).toBe(403);
    expect(savedReports()).toEqual([]);
  });

  it("stops at 200 reports a day", async () => {
    for (let index = 0; index < 199; index++) save(TODAY);
    save("2027-01-01");

    expect((await send(report)).status).toBe(201);
    expect((await send(report)).status).toBe(429);
  });
});

describe("a failure", () => {
  it.each([
    [
      "a wrong secret",
      { success: false, "error-codes": ["invalid-input-secret"] },
    ],
    ["an unknown answer", { hello: "world" }],
  ])("is not blamed on the visitor: %s", async (_case, verdict) => {
    const log = vi.spyOn(console, "error").mockReturnValue();
    answerOfTurnstile(verdict);

    expect((await send(report)).status).toBe(503);
    expect(log).toHaveBeenCalledOnce();
  });

  it("of the database is logged without the message", async () => {
    const log = vi.spyOn(console, "error").mockReturnValue();
    database.exec("DROP TABLE reports");

    expect((await send(report)).status).toBe(503);
    const written = JSON.stringify(log.mock.calls);
    expect(written).toContain("no such table");
    expect(written).not.toContain(report.message);
    expect(written).not.toContain("192.0.2.1");
  });
});

describe("the other addresses", () => {
  it.each([
    ["GET", "/api/reports", 405],
    ["POST", "/api/unknown", 404],
  ])("%s %s gives %i", async (method, path, status) => {
    const request = new Request(`https://toukivisa.example${path}`, { method });

    expect((await worker.fetch(request, environment())).status).toBe(status);
  });
});

describe("every night", () => {
  it("deletes the reports after 90 days", async () => {
    save("2026-10-05");
    save("2026-10-04");
    save("2026-01-01");
    await worker.scheduled({}, environment());

    expect(savedReports()).toMatchObject([{ received_on: "2026-10-05" }]);
  });
});
