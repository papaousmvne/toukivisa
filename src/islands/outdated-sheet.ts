import { isFresh, utcToday } from "../domain/confidence";

// The page was built while its sheet was fresh. When the sheet has become too
// old since then, show the other version, already written in the page.
// It only downgrades: a wrong clock can never make a sheet "Vérifié".
const verifiedOn =
  document.querySelector<HTMLElement>("[data-verified-on]")?.dataset[
    "verifiedOn"
  ];

if (verifiedOn && !isFresh(verifiedOn, utcToday())) {
  for (const element of document.querySelectorAll<HTMLElement>("[data-when]")) {
    element.hidden = element.dataset["when"] === "fresh";
  }
}
