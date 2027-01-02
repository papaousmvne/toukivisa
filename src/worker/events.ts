import { CountryEvent, type VisitEvent } from "../content/event";
import { utcToday } from "../domain/confidence";
import { readJson } from "./body";
import type { Environment } from "./environment";
import { logFailure } from "./log";
import { empty } from "./responses";
import { senderOf } from "./sender";

const COLUMNS: Record<VisitEvent, string> = {
  visit: "visits",
  outbound_click: "outbound_clicks",
};

/** Always the same answer: the page does not read it, and has nothing to do. */
export async function receiveEvent(
  request: Request,
  env: Environment,
): Promise<Response> {
  try {
    await count(request, env);
  } catch (error) {
    logFailure("/api/events", error);
  }
  return empty(204);
}

async function count(request: Request, env: Environment): Promise<void> {
  const parsed = CountryEvent.safeParse(await readJson(request));
  if (!parsed.success) return;

  const { success } = await env.EVENT_LIMITER.limit({ key: senderOf(request) });
  if (!success) return;

  const column = COLUMNS[parsed.data.event];
  await env.DB.prepare(
    `INSERT INTO daily_counts (day, country_code, ${column})
     VALUES (?1, ?2, 1)
     ON CONFLICT (day, country_code) DO UPDATE SET ${column} = ${column} + 1`,
  )
    .bind(utcToday(), parsed.data.countryCode)
    .run();
}
