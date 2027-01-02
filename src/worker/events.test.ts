import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeEnvironment, postJson } from "./fake-environment";
import worker from "./index";

const visit = { countryCode: "GB", event: "visit" };
const click = { countryCode: "GB", event: "outbound_click" };

let fake: ReturnType<typeof fakeEnvironment>;

const send = (body: unknown) =>
  worker.fetch(postJson("/api/events", body), fake.env);

const STATS = new URL("../../scripts/stats.sql", import.meta.url);

const counts = () =>
  fake.database
    .prepare("SELECT * FROM daily_counts")
    .all()
    .map((row) => ({ ...row }));

beforeEach(() => {
  fake = fakeEnvironment();
  vi.useFakeTimers({ now: new Date("2027-01-02T12:00:00Z"), toFake: ["Date"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the events of the country pages", () => {
  it("are added up by country and by day", async () => {
    for (const body of [visit, visit, click, { ...visit, countryCode: "MA" }]) {
      expect((await send(body)).status).toBe(204);
    }
    vi.setSystemTime(new Date("2027-01-03T00:00:00Z"));
    await send(visit);

    expect(counts()).toEqual([
      { day: "2027-01-02", country_code: "GB", visits: 2, outbound_clicks: 1 },
      { day: "2027-01-02", country_code: "MA", visits: 1, outbound_clicks: 0 },
      { day: "2027-01-03", country_code: "GB", visits: 1, outbound_clicks: 0 },
    ]);
  });

  it.each([
    ["an unknown country", { ...visit, countryCode: "ZZ" }],
    ["an unknown event", { ...visit, event: "visits" }],
    ["an unexpected field", { ...visit, visitor: "1" }],
    ["a broken document", "{"],
  ])("are ignored with %s", async (_case, body) => {
    expect((await send(body)).status).toBe(204);
    expect(counts()).toEqual([]);
  });

  it("are limited for each connection", async () => {
    fake.env.EVENT_LIMITER.limit.mockResolvedValue({ success: false });

    expect((await send(visit)).status).toBe(204);
    expect(counts()).toEqual([]);
    expect(fake.env.EVENT_LIMITER.limit).toHaveBeenCalledWith({
      key: "192.0.2.1",
    });
  });

  it("do not disturb the visitor when the database fails", async () => {
    const log = vi.spyOn(console, "error").mockReturnValue();
    fake.database.exec("DROP TABLE daily_counts");

    expect((await send(visit)).status).toBe(204);
    expect(log).toHaveBeenCalledOnce();
    expect(JSON.stringify(log.mock.calls)).not.toContain("192.0.2.1");
  });
});

it("the statistics give the share of useful visits over 30 days", () => {
  fake.database.exec(`INSERT INTO daily_counts VALUES
    (date('now'), 'GB', 3, 1),
    (date('now', '-29 days'), 'GB', 5, 1),
    (date('now', '-30 days'), 'GB', 100, 100),
    (date('now'), 'MA', 9, 0)`);
  const rows = fake.database.prepare(readFileSync(STATS, "utf8")).all();

  expect(rows.map((row) => ({ ...row }))).toEqual([
    { country_code: "MA", visits: 9, clicks: 0, percent: 0 },
    { country_code: "GB", visits: 8, clicks: 2, percent: 25 },
  ]);
});
