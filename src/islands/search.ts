import { pickSuggestions } from "../content/suggestions";
import { searchCountries } from "../domain/search";

// The rows are already in the page: they are only hidden, sorted and labelled.

function all<T extends HTMLElement>(part: string): T[] {
  return [...document.querySelectorAll<T>(`[data-search="${part}"]`)];
}

function one<T extends HTMLElement>(part: string): T {
  const [element] = all<T>(part);
  if (!element) throw new Error(`The page has no "${part}"`);
  return element;
}

const input = one<HTMLInputElement>("input");
const suggestions = one("suggestions");
const list = one("list");
const count = one("count");
const noResult = one("no-result");

const countries = all("country").map((row) => {
  const label = row.querySelector<HTMLElement>("[data-name]");
  return {
    row,
    label,
    name: label?.textContent ?? "",
    synonyms: row.dataset["synonyms"]?.split("|") ?? [],
  };
});

function update(): void {
  const results = searchCountries(countries, input.value);

  for (const { row } of countries) row.hidden = true;
  for (const { country, synonym } of results) {
    const { row, label, name } = country;
    row.hidden = false;
    if (label) label.textContent = synonym ? `${name} (${synonym})` : name;
  }
  list.append(...results.map(({ country }) => country.row));

  count.textContent = String(results.length);
  list.hidden = results.length === 0;
  noResult.hidden = results.length > 0;
  // Brings the results closer to the field, above the keyboard of a phone.
  for (const element of all("idle")) element.hidden = input.value !== "";
}

/** Not for a suggestion: once pressed, it must stay there to keep the focus. */
function updateFromField(): void {
  suggestions.hidden = input.value !== "";
  update();
}

input.addEventListener("input", updateFromField);

const names = pickSuggestions(Math.random);
for (const [index, button] of all("suggestion").entries()) {
  const name = names[index] ?? "";
  button.textContent = name;
  button.addEventListener("click", () => {
    input.value = name;
    update();
  });
}

one("clear").addEventListener("click", () => {
  input.value = "";
  updateFromField();
  input.focus();
});

// The browser may put the text back in the field when the visitor returns.
window.addEventListener("pageshow", () => {
  if (input.value !== "") updateFromField();
});

one("form").classList.remove("invisible");
