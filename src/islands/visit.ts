import type { VisitEvent } from "../content/event";
import { one } from "./parts";

const { countryCode } = one("sheet").dataset;

/**
 * Counts an event once per visit. The browser keeps the mark with this entry
 * of its history: a reload or a way back is the same visit, and nothing is
 * stored about the visitor.
 */
function count(event: VisitEvent): void {
  const state = history.state as Partial<Record<VisitEvent, true>> | null;
  if (state?.[event]) return;
  history.replaceState({ ...state, [event]: true }, "");

  // Sent even if the page closes. Nothing waits for the answer.
  navigator.sendBeacon(
    "/api/events",
    new Blob([JSON.stringify({ countryCode, event })], {
      type: "application/json",
    }),
  );
}

function countClick({ target, button }: MouseEvent): void {
  // The right button only opens a menu.
  const isOpening = button === 0 || button === 1;
  const isOfficial =
    target instanceof Element && target.closest("a[data-official]");
  if (isOpening && isOfficial) count("outbound_click");
}

// Chrome can prepare a page that the visitor never opens.
if ("prerendering" in document && document.prerendering) {
  document.addEventListener(
    "prerenderingchange",
    () => {
      count("visit");
    },
    { once: true },
  );
} else {
  count("visit");
}
document.addEventListener("click", countClick);
// The middle button, which opens a tab without a "click".
document.addEventListener("auxclick", countClick);
