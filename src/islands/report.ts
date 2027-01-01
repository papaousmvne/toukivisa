import type { ReportFailure } from "../domain/report";
import { all, one } from "./parts";
import { loadTurnstile, proveHuman } from "./turnstile";

const form = one<HTMLFormElement>("report-form");
const field = one<HTMLTextAreaElement>("report-message");
const button = one<HTMLButtonElement>("report-send");
const check = one("report-check");
const thanks = one("report-thanks");
const thanksTitle = one("report-thanks-title");
const failures = all("report-failure");

const TIMEOUT = 20_000;
const { countryCode = "", empty = "" } = form.dataset;
const { sending = "", retry = "" } = button.dataset;
let isSending = false;

/** Spaces are not an answer, although "required" accepts them. */
function checkField(): void {
  field.setCustomValidity(field.value.trim() ? "" : empty);
}

async function send(): Promise<ReportFailure | null> {
  let turnstileToken: string;
  try {
    turnstileToken = await proveHuman(check);
  } catch {
    // Without a network, the check of robots fails first.
    return navigator.onLine ? "robot" : "unsent";
  }

  try {
    const { ok, status } = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        countryCode,
        message: field.value,
        turnstileToken,
      }),
      signal: AbortSignal.timeout(TIMEOUT),
    });
    if (ok) return null;
    if (status === 429) return "busy";
    return status === 403 ? "robot" : "unsent";
  } catch {
    return "unsent";
  }
}

function showFailure(failure: ReportFailure | null): void {
  for (const notice of failures) {
    notice.hidden = notice.dataset["failure"] !== failure;
    if (!notice.hidden) notice.scrollIntoView({ block: "nearest" });
  }
}

async function submit(): Promise<void> {
  if (isSending) return;
  isSending = true;
  button.textContent = sending;
  // Hidden first: a second identical failure is then announced too.
  showFailure(null);

  const failure = await send();
  isSending = false;
  button.textContent = retry;
  if (failure) {
    showFailure(failure);
    return;
  }
  form.hidden = true;
  thanks.hidden = false;
  thanksTitle.focus();
}

/** Going back keeps the sheet as it was, with its way back to the list. */
function goBack(event: MouseEvent): void {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  history.back();
}

checkField();
field.addEventListener("input", checkField);
form.addEventListener("submit", (event) => {
  event.preventDefault();
  void submit();
});
// In a new tab, there is nothing to go back to. "history.length" does not tell:
// it also counts the pages that come after. An older browser follows the link.
const canGoBack = "navigation" in window && window.navigation.canGoBack;
for (const link of document.querySelectorAll("a")) {
  const isPrevious = link.href === document.referrer && canGoBack;
  if (isPrevious) link.addEventListener("click", goBack);
}
// Not for someone who only looks at the page. "send" handles a failure.
field.addEventListener(
  "focus",
  () => {
    loadTurnstile().catch(() => undefined);
  },
  { once: true },
);
