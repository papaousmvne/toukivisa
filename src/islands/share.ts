import { isFresh, utcToday } from "../domain/confidence";
import { one } from "./parts";

const button = one("share");
const label = one("share-label");
const status = one("share-status");
const field = one("share-link");
const input = one<HTMLInputElement>("share-address");

const LABEL = label.textContent;
const COPIED = "Lien copié";
const COPIED_TIME = 3000;
let copiedTimer: number | undefined;

// Without what follows the address: it belongs to the visit, not to the page.
const url = location.origin + location.pathname;

/** The menu of a phone. A computer has one too, but a link is quicker there. */
const hasMenu = "share" in navigator && matchMedia("(pointer: coarse)").matches;

/** The page may have been built before its sheet became too old. */
function currentMessage(): string {
  const { message = "", outdatedMessage, verified = "" } = button.dataset;
  return outdatedMessage && !isFresh(verified, utcToday())
    ? outdatedMessage
    : message;
}

async function share(): Promise<void> {
  if (!hasMenu) return copy();
  const { title = "" } = button.dataset;
  try {
    await navigator.share({ title, text: currentMessage(), url });
  } catch (error) {
    // The visitor closed the menu, or it was already open.
    const isHarmless =
      error instanceof DOMException &&
      ["AbortError", "InvalidStateError"].includes(error.name);
    if (isHarmless) return;
    await copy();
  }
}

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    showLink();
    return;
  }
  label.textContent = COPIED;
  status.textContent = COPIED;
  clearTimeout(copiedTimer);
  copiedTimer = window.setTimeout(() => {
    label.textContent = LABEL;
    status.textContent = "";
  }, COPIED_TIME);
}

function showLink(): void {
  field.hidden = false;
  input.value = url;
  input.focus();
  input.select();
}

button.addEventListener("click", () => {
  void share();
});
button.hidden = false;
