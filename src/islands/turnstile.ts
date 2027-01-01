import { TURNSTILE_ACTION } from "../domain/report";

// The only script of another site. It must come from this address.
const SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
/** Public, like the page that contains it. The secret stays in Cloudflare. */
const SITE_KEY = "0x4AAAAAAHNGOxuWxnS4JXL_";
/** Given by Cloudflare for tests: it accepts everyone. */
const TEST_KEY = "1x00000000000000000000AA";
const PATIENCE = 20_000;
/** Under this width, in pixels, only the compact widget fits. */
const FLEXIBLE_WIDTH = 300;

type Turnstile = {
  render: (container: HTMLElement, options: object) => string;
  remove: (widget: string) => void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile> | undefined;

/** Loads the script once, or again after a failure. */
export function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.addEventListener("load", () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error("Turnstile is missing"));
    });
    script.addEventListener("error", () => {
      reject(new Error("Turnstile is blocked"));
    });
    document.head.append(script);
  }).catch((error: unknown) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

/**
 * Gives a token that is used once and expires after 5 minutes, so one is made
 * for each attempt. Nothing is displayed unless Cloudflare has a doubt.
 */
export async function proveHuman(container: HTMLElement): Promise<string> {
  // The container is hidden while it is empty, and would measure zero.
  const width = container.parentElement?.clientWidth ?? 0;
  // A script that arrives too late is kept for the next attempt.
  const turnstile = await Promise.race([loadTurnstile(), giveUp()]);

  let timer: number | undefined;
  let widget: string | undefined;
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = () => {
        reject(new Error("Turnstile failed"));
      };
      timer = window.setTimeout(fail, PATIENCE);
      widget = turnstile.render(container, {
        sitekey: location.hostname === "localhost" ? TEST_KEY : SITE_KEY,
        action: TURNSTILE_ACTION,
        appearance: "interaction-only",
        language: "fr",
        retry: "never",
        size: width < FLEXIBLE_WIDTH ? "compact" : "flexible",
        callback: resolve,
        "error-callback": fail,
        "timeout-callback": fail,
        "unsupported-callback": fail,
        // The visitor has a box to check, and can take their time.
        "before-interactive-callback": () => {
          clearTimeout(timer);
          container.scrollIntoView({ block: "center" });
        },
      });
    });
  } finally {
    clearTimeout(timer);
    if (widget) turnstile.remove(widget);
  }
}

function giveUp(): Promise<never> {
  return new Promise((_resolve, reject) => {
    setTimeout(() => {
      reject(new Error("Turnstile is too slow"));
    }, PATIENCE);
  });
}
