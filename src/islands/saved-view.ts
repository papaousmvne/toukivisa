// What the visitor was looking at, kept by the tab until it is closed.

const addressNow = () => location.pathname + location.search;

/** False for a reload, or the buttons of the browser: it restores the scroll. */
export function isNewVisit(): boolean {
  const [visit] = performance.getEntriesByType("navigation");
  return (
    visit instanceof PerformanceNavigationTiming && visit.type === "navigate"
  );
}

/** Keeps a value each time the visitor leaves the page. */
export function keepOnLeave(key: string, read: () => unknown): void {
  window.addEventListener("pagehide", () => {
    const saved = { address: addressNow(), value: read() };
    try {
      sessionStorage.setItem(key, JSON.stringify(saved));
    } catch {
      // Some browsers refuse: the page then opens on its first view.
    }
  });
}

/** Only for a visitor who comes back: a new visit starts from the beginning. */
export function readKept<T>(key: string): T | null {
  const isFromSheet = document.referrer.startsWith(`${location.origin}/pays/`);
  if (isNewVisit() && !isFromSheet) return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null") as {
      address: string;
      value: T;
    } | null;
    return saved?.address === addressNow() ? saved.value : null;
  } catch {
    return null;
  }
}
