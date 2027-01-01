import type { Environment } from "./environment";
import { problem } from "./problem";
import { deleteOldReports, receiveReport } from "./reports";

// Only receives /api/*, see wrangler.jsonc: the pages are static files.
export default {
  async fetch(request: Request, env: Environment): Promise<Response> {
    if (new URL(request.url).pathname !== "/api/reports") return problem(404);
    if (request.method !== "POST") return problem(405, { Allow: "POST" });
    try {
      return await receiveReport(request, env);
    } catch (error) {
      logFailure(error);
      return problem(503);
    }
  },

  /** Every night. An error marks the run as failed in Cloudflare. */
  async scheduled(_event: unknown, env: Environment): Promise<void> {
    await deleteOldReports(env);
  },
};

/** Never the message of the visitor, nor their address. */
function logFailure(error: unknown): void {
  const reason = error instanceof Error ? error.message : "unknown";
  console.error(JSON.stringify({ task: "report", reason }));
}
