import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { vi } from "vitest";

const MIGRATIONS = new URL("../../migrations/", import.meta.url);

/** For tests: the real tables, with the same interface as Cloudflare. */
export function fakeEnvironment() {
  const database = new DatabaseSync(":memory:");
  for (const file of readdirSync(MIGRATIONS).sort()) {
    database.exec(readFileSync(new URL(file, MIGRATIONS), "utf8"));
  }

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
  const limiter = () => ({ limit: vi.fn(async () => ({ success: true })) });

  return {
    database,
    env: {
      DB: { prepare },
      REPORT_LIMITER: limiter(),
      EVENT_LIMITER: limiter(),
      TURNSTILE_SECRET_KEY: "secret",
    },
  };
}

/** A request as the browser sends it, from a documentation address. */
export function postJson(
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return new Request(`https://toukivisa.example${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Content-Length": String(new TextEncoder().encode(text).length),
      "CF-Connecting-IP": "192.0.2.1",
      ...headers,
    },
    body: text,
  });
}
