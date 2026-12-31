type SearchableCountry = { name: string; synonyms: readonly string[] };

const NAME_START = 0;
const NAME_WORD = 1;
const SYNONYM = 2;
const SEPARATE_WORDS = 3;
const NO_MATCH = 4;

const ARTICLES = ["le", "la", "les", "l"];

/** Splits a text into lowercase words, without accents or punctuation. */
function toWords(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== "");
}

/** Drops a leading article, unless it is the whole query. */
function withoutArticle(words: string[]): string[] {
  const [first = "", ...rest] = words;
  return rest.length > 0 && ARTICLES.includes(first) ? rest : words;
}

/**
 * Index of the first word from which the text starts with the query, or -1.
 * Words are joined, so "cote divoire" matches "Côte d'Ivoire".
 */
function matchIndex(text: string, query: string): number {
  const words = toWords(text);
  return words.findIndex((_word, index) =>
    words.slice(index).join("").startsWith(query),
  );
}

function rankOf(country: SearchableCountry, queryWords: string[]): number {
  const query = queryWords.join("");
  const nameIndex = matchIndex(country.name, query);
  if (nameIndex === 0) return NAME_START;
  if (nameIndex > 0) return NAME_WORD;

  const matches = (text: string, part: string) => matchIndex(text, part) !== -1;
  if (country.synonyms.some((synonym) => matches(synonym, query))) {
    return SYNONYM;
  }

  // Last resort: "le maroc" or "emirats unis", where the words do not follow.
  const texts = [country.name, ...country.synonyms];
  const matchesEveryWord = withoutArticle(queryWords).every((word) =>
    texts.some((text) => matches(text, word)),
  );
  return matchesEveryWord ? SEPARATE_WORDS : NO_MATCH;
}

/** Best matches first. An empty query keeps every country in its order. */
export function searchCountries<T extends SearchableCountry>(
  countries: readonly T[],
  query: string,
): T[] {
  const queryWords = toWords(query);
  if (queryWords.length === 0) return [...countries];

  return countries
    .map((country) => ({ country, rank: rankOf(country, queryWords) }))
    .filter(({ rank }) => rank !== NO_MATCH)
    .sort(
      (a, b) =>
        a.rank - b.rank || a.country.name.localeCompare(b.country.name, "fr"),
    )
    .map(({ country }) => country);
}
