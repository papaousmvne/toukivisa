import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeEnvironment, postJson } from "./fake-environment";
import worker from "./index";

const TODAY = "2027-01-02";
const report = {
  countryCode: "GB",
  message: "Le prix a changé.",
  turnstileToken: "token",
};

let fake: ReturnType<typeof fakeEnvironment>;

const answerOfTurnstile = (verdict: object) =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json(verdict)),
  );

const send = (body: unknown, headers?: Record<string, string>) =>
  worker.fetch(postJson("/api/reports", body, headers), fake.env);

const savedReports = () =>
  fake.database
    .prepare("SELECT country_code, message, received_on FROM reports")
    .all()
    .map((row) => ({ ...row }));

function save(receivedOn: string) {
  fake.database
    .prepare(
      "INSERT INTO reports (country_code, message, received_on) VALUES ('GB', 'Ancien', ?)",
    )
    .run(receivedOn);
}

beforeEach(() => {
  fake = fakeEnvironment();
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
    fake.env.REPORT_LIMITER.limit.mockResolvedValue({ success: false });
    const response = await send(report);

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("60");
    expect(fake.env.REPORT_LIMITER.limit).toHaveBeenCalledExactlyOnceWith({
      key: "192.0.2.1",
    });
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

    expect(fake.env.REPORT_LIMITER.limit).toHaveBeenCalledExactlyOnceWith({
      key,
    });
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
    fake.database.exec("DROP TABLE reports");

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

    expect((await worker.fetch(request, fake.env)).status).toBe(status);
  });
});

describe("every night", () => {
  it("deletes the reports after 90 days", async () => {
    save("2026-10-05");
    save("2026-10-04");
    save("2026-01-01");
    await worker.scheduled({}, fake.env);

    expect(savedReports()).toMatchObject([{ received_on: "2026-10-05" }]);
  });
});
