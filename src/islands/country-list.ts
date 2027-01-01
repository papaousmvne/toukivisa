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
import { scrollBehavior } from "./motion";
import { all, one } from "./parts";
import { isNewVisit, keepOnLeave, readKept } from "./saved-view";

// The rows are already in the page: they are only hidden, sorted and labelled.

const page = one("page");
const bar = one("bar");
const form = one<HTMLFormElement>("form");
const input = one<HTMLInputElement>("input");
const levels = one<HTMLFieldSetElement>("levels");
const filters = one<HTMLDialogElement>("filters");
const openFilters = one("open-filters");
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
    name: label?.dataset.name ?? "",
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

type ShowListener = (
  rows: ReadonlySet<HTMLElement>,
  isAnimated: boolean,
) => void;
let shownRows: ReadonlySet<HTMLElement> = new Set();
let listener: ShowListener | null = null;

/** Tells which rows are shown, now and after each change. */
export function onShow(newListener: ShowListener): void {
  listener = newListener;
  listener(shownRows, false);
}

/** The rows are in alphabetical order, as for an empty query. */
let sortedFor = "";

function show(criteria: Criteria, isAnimated = false): void {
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

  shownRows = new Set([...shown].map(({ row }) => row));
  listener?.(shownRows, isAnimated);

  for (const count of all("count")) count.textContent = String(shown.size);
  rows.hidden = shown.size === 0;
  noResult.hidden = shown.size > 0;

  // Without the levels, which are always in sight when one is chosen.
  const active =
    criteria.regions.length +
    Number(criteria.minimumDays !== null) +
    Number(criteria.verifiedOnly);
  filterCount.textContent = active > 0 ? ` (${active})` : "";

  const isSearching = criteria.query !== "";
  introduction.hidden = isSearching;
  suggestions.hidden = isSearching;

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
      openFilters.focus();
    };
  }
}

function update(): void {
  const criteria = readForm();
  show(criteria, true);
  // Replaced, not added: going back leaves the list, not the last letter.
  history.replaceState(null, "", addressOf(criteria));
}

/** From the bar to the list: zero when the list covers the map. */
const gap = () => results.getBoundingClientRect().top - bar.offsetHeight;

const toListStart = () => gap() + window.scrollY;

/** Moves the list of a small screen over the map, or back under it. */
function moveList(open: boolean): void {
  window.scrollTo({
    top: open ? toListStart() : 0,
    behavior: scrollBehavior(),
  });
}

/** When the text changes: the results must be above the keyboard of a phone. */
function followText(): void {
  moveList(input.value !== "");
}

const suggested = pickSuggestions(Math.random);
for (const [index, button] of all("suggestion").entries()) {
  const name = suggested[index] ?? "";
  button.textContent = name;
  // Safari gives no focus to a pressed button: the field must keep it.
  button.addEventListener("mousedown", (event) => {
    event.preventDefault();
  });
  button.addEventListener("click", () => {
    input.value = name;
    update();
    followText();
    input.focus();
  });
}

for (const button of all("clear")) {
  button.addEventListener("click", () => {
    form.reset();
    update();
    if (!button.checkVisibility()) input.focus();
  });
}

// The levels belong to the form, but are not inside it in the page.
form.addEventListener("input", update);
levels.addEventListener("input", () => {
  update();
  // Chosen far down a longer list: back to the first of the countries left.
  if (gap() < 0) window.scrollTo({ top: toListStart() });
});
input.addEventListener("input", followText);
one("show-results").addEventListener("click", () => {
  filters.close();
  moveList(true);
  results.focus({ preventScroll: true });
});
openFilters.addEventListener("click", () => {
  filters.showModal();
});
filters.addEventListener("click", ({ target }) => {
  // Its content fills it: a click on the dialog itself is outside of it.
  if (target === filters) filters.close();
});
one("show-map").addEventListener("click", () => {
  moveList(false);
  map.focus({ preventScroll: true });
});

const followScroll = () => page.toggleAttribute("data-open", gap() <= 1);
window.addEventListener("scroll", followScroll, { passive: true });
window.addEventListener("resize", followScroll);
form.addEventListener("submit", (event) => {
  event.preventDefault();
});

/** On a small screen, the levels scroll sideways. */
function showChosenLevel(): void {
  const chip = levels.querySelector(":checked")?.closest("label");
  const line = chip?.parentElement;
  if (!chip || !line) return;
  const margin = parseFloat(getComputedStyle(line).paddingLeft);
  line.scrollLeft +=
    chip.getBoundingClientRect().left -
    line.getBoundingClientRect().left -
    margin;
}

function showAddress(): void {
  const criteria = parseCriteria(new URLSearchParams(location.search));
  fillForm(criteria);
  show(criteria);
  showChosenLevel();
}

levels.disabled = false;
form.classList.remove("invisible");
page.toggleAttribute("data-ready", true);
showAddress();

// For a reload, the browser itself restores the place in the list.
if (isNewVisit() && location.hash === "") {
  const keptScroll = readKept<number>("scroll");
  if (keptScroll !== null) window.scrollTo({ top: keptScroll });
  // A link to a search shows its results.
  else if (input.value !== "") window.scrollTo({ top: toListStart() });
}
keepOnLeave("scroll", () => window.scrollY);
followScroll();

// The browser may change the controls when the visitor returns.
window.addEventListener("pageshow", showAddress);
// Going back can also stay in the page, after a link such as "#sources".
window.addEventListener("popstate", showAddress);
