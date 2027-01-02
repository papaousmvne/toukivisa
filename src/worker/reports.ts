import { Report } from "../content/report";
import { utcToday } from "../domain/confidence";
import { readJson } from "./body";
import type { Environment } from "./environment";
import { empty, problem } from "./responses";
import { senderOf } from "./sender";
import { isHuman } from "./turnstile";

const KEPT_DAYS = 90;
/** Far above what is expected: it protects the free quota of the database. */
const MAX_PER_DAY = 200;

export async function receiveReport(
  request: Request,
  env: Environment,
): Promise<Response> {
  const report = Report.safeParse(await readJson(request));
  if (!report.success) return problem(400);
  const { countryCode, message, turnstileToken } = report.data;

  const { success } = await env.REPORT_LIMITER.limit({
    key: senderOf(request),
  });
  if (!success) return problem(429, { "Retry-After": "60" });

  if (!(await isHuman(turnstileToken, env.TURNSTILE_SECRET_KEY))) {
    return problem(403);
  }

  const today = utcToday();
  // One query: two reports at the same time cannot both be the last one.
  const { meta } = await env.DB.prepare(
    `INSERT INTO reports (country_code, message, received_on)
     SELECT ?1, ?2, ?3
     WHERE (SELECT count(*) FROM reports WHERE received_on = ?3) < ${MAX_PER_DAY}`,
  )
    .bind(countryCode, message, today)
    .run();
  return meta.changes > 0 ? empty(201) : problem(429);
}

export async function deleteOldReports(env: Environment): Promise<void> {
  await env.DB.prepare(
    `DELETE FROM reports WHERE received_on <= date(?1, '-${KEPT_DAYS} days')`,
  )
    .bind(utcToday())
    .run();
}
