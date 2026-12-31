import { isFresh, utcToday } from "../domain/confidence";

// The page was built while its sheets were fresh. When one has become too old
// since then, show its other version, already written in the page.
// It only downgrades: a wrong clock can never make a sheet "Vérifié".
const today = utcToday();

for (const sheet of document.querySelectorAll<HTMLElement>(
  "[data-verified-on]",
)) {
  if (isFresh(sheet.dataset["verifiedOn"] ?? "", today)) continue;

  for (const element of sheet.querySelectorAll<HTMLElement>("[data-when]")) {
    element.hidden = element.dataset["when"] === "fresh";
  }
}
