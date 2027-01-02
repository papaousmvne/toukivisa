import type { Environment } from "./environment";
import { receiveEvent } from "./events";
import { logFailure } from "./log";
import { deleteOldReports, receiveReport } from "./reports";
import { problem } from "./responses";

const ROUTES = new Map([
  ["/api/reports", receiveReport],
  ["/api/events", receiveEvent],
]);

// Only receives /api/*, see wrangler.jsonc: the pages are static files.
export default {
  async fetch(request: Request, env: Environment): Promise<Response> {
    const route = new URL(request.url).pathname;
    const receive = ROUTES.get(route);
    if (!receive) return problem(404);
    if (request.method !== "POST") return problem(405, { Allow: "POST" });
    try {
      return await receive(request, env);
    } catch (error) {
      logFailure(route, error);
      return problem(503);
    }
  },

  /** Every night. An error marks the run as failed in Cloudflare. */
  async scheduled(_event: unknown, env: Environment): Promise<void> {
    await deleteOldReports(env);
  },
};
