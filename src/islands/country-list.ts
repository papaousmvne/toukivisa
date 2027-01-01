import { describeFilter } from "../content/labels";
import {
  addressOf,
  paramsOf,
  parseCriteria,
  type Criteria,
} from "../content/list-address";
import { pickSuggestions } from "../content/suggestions";
import {
  currentConfidence,
  utcToday,
  type Confidence,
} from "../domain/confidence";
import { bestRelaxation, matchesFilters } from "../domain/filters";
import type { Level } from "../domain/level";
import type { Region } from "../domain/region";
import { searchCountries } from "../domain/search";

// The rows are already in the page: they are only hidden, sorted and labelled.

function all<T extends HTMLElement>(part: string): T[] {
  return [...document.querySelectorAll<T>(`[data-list="${part}"]`)];
}

function one<T extends HTMLElement>(part: string): T {
  const [element] = all<T>(part);
  if (!element) throw new Error(`The page has no "${part}"`);
  return element;
}

const form = one<HTMLFormElement>("form");
const input = one<HTMLInputElement>("input");
const levels = one<HTMLFieldSetElement>("levels");
const filters = one<HTMLDetailsElement>("filters");
const filterSummary = one("filter-summary");
const filterCount = one("filter-count");
const suggestions = one("suggestions");
const introduction = one("introduction");
const map = one("map");
const rows = one("rows");
const results = one("results");
const noResult = one("no-result");
const relax = one("relax");

const today = utcToday();
const countries = all("country").map((row) => {
  const label = row.querySelector<HTMLElement>("[data-name]");
  const { synonyms, level, region, days, confidence, verifiedOn } =
    row.dataset as Record<string, string | undefined>;
  return {
    row,
    label,
    name: label?.textContent.trim() ?? "",
    synonyms: synonyms?.split("|") ?? [],
    level: level as Level,
    region: region as Region,
    durationDays: days ? Number(days) : null,
    confidence: currentConfidence(
      confidence as Confidence,
      verifiedOn ?? null,
      today,
    ),
  };
});

function readForm(): Criteria {
  const params = new URLSearchParams();
  for (const [name, value] of new FormData(form)) {
    params.append(name, String(value));
  }
  return parseCriteria(params);
}

function fillForm(criteria: Criteria): void {
  const params = paramsOf(criteria);
  for (const control of form.elements) {
    if (!(control instanceof HTMLInputElement)) continue;
    const value = params.get(control.name) ?? "";
    if (control === input) input.value = value;
    else control.checked = value.split(",").includes(control.value);
  }
}

/** The rows are in alphabetical order, as for an empty query. */
let sortedFor = "";

function show(criteria: Criteria): void {
  const found = searchCountries(countries, criteria.query);

  // Moving a row is slow on a cheap phone, and filters keep the order.
  if (criteria.query !== sortedFor) {
    for (const { country, synonym } of found) {
      const { label, name } = country;
      if (label) label.textContent = synonym ? `${name} (${synonym})` : name;
    }
    rows.append(...found.map(({ country }) => country.row));
    sortedFor = criteria.query;
  }
  const shown = new Set(
    found
      .map(({ country }) => country)
      .filter((country) => matchesFilters(country, criteria)),
  );
  for (const country of countries) country.row.hidden = !shown.has(country);

  for (const count of all("count")) count.textContent = String(shown.size);
  rows.hidden = shown.size === 0;
  noResult.hidden = shown.size > 0;

  // Without the levels, which are always in sight when one is chosen.
  const active =
    criteria.regions.length +
    Number(criteria.minimumDays !== null) +
    Number(criteria.verifiedOnly);
  filterCount.textContent = active > 0 ? ` (${active})` : "";

  introduction.hidden = criteria.query !== "";
  // On a wide screen, the map is beside the list.
  map.classList.toggle("max-lg:hidden", criteria.query !== "");

  const relaxation =
    shown.size === 0
      ? bestRelaxation(
          found.map(({ country }) => country),
          criteria,
        )
      : null;
  relax.hidden = relaxation === null;
  if (relaxation) {
    relax.textContent = `Retirer «\u00a0${describeFilter(criteria, relaxation.removed)}\u00a0»\u00a0: ${relaxation.count}\u00a0pays`;
    relax.onclick = () => {
      fillForm({ ...relaxation.filters, query: criteria.query });
      update();
      // This button is now hidden. The field would open the keyboard.
      filterSummary.focus();
    };
  }
}

function update(): void {
  const criteria = readForm();
  show(criteria);
  // Replaced, not added: going back leaves the list, not the last letter.
  history.replaceState(null, "", addressOf(criteria));
}

/**
 * Brings the results closer to the field, above the keyboard of a phone.
 * Only when the text changes: a control just pressed must not disappear.
 */
function makeRoom(): void {
  const isSearching = input.value !== "";
  suggestions.hidden = isSearching;
  // Beside the map of a wide screen, the levels are its legend.
  levels.classList.toggle(
    "max-lg:hidden",
    isSearching && !levels.querySelector(":checked"),
  );
}

const suggested = pickSuggestions(Math.random);
for (const [index, button] of all("suggestion").entries()) {
  const name = suggested[index] ?? "";
  button.textContent = name;
  button.addEventListener("click", () => {
    input.value = name;
    update();
  });
}

for (const button of all("clear")) {
  button.addEventListener("click", () => {
    form.reset();
    makeRoom();
    update();
    if (!button.checkVisibility()) input.focus();
  });
}

// The levels belong to the form, but are not inside it in the page.
form.addEventListener("input", update);
levels.addEventListener("input", update);
input.addEventListener("input", makeRoom);
one("show-results").addEventListener("click", () => {
  filters.open = false;
  results.scrollIntoView();
  results.focus({ preventScroll: true });
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
});

function showAddress(): void {
  const criteria = parseCriteria(new URLSearchParams(location.search));
  fillForm(criteria);
  makeRoom();
  show(criteria);
}

showAddress();
// The browser may change the controls when the visitor returns.
window.addEventListener("pageshow", showAddress);
// Going back can also stay in the page, after a link such as "#sources".
window.addEventListener("popstate", showAddress);

levels.disabled = false;
form.classList.remove("invisible");
