// The part of the Cloudflare types that the worker uses. The whole package
// would replace the browser types of the site.

type Statement = {
  bind: (...values: string[]) => Statement;
  run: () => Promise<{ meta: { changes: number } }>;
};

/** Declared in wrangler.jsonc, except the secret. */
export type Environment = {
  DB: { prepare: (query: string) => Statement };
  REPORT_LIMITER: {
    limit: (options: { key: string }) => Promise<{ success: boolean }>;
  };
  /** Set with "wrangler secret put". Missing until then. */
  TURNSTILE_SECRET_KEY?: string;
};
