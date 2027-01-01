type SearchableCountry = { name: string; synonyms: readonly string[] };

const NAME_START = 0;
const NAME_WORD = 1;
const SYNONYM = 2;
const SEPARATE_WORDS = 3;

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

type Match = {
  rank: number;
  /** The other name that matched, when the name of the country did not. */
  synonym: string | null;
};

function matchOf(
  country: SearchableCountry,
  queryWords: string[],
): Match | null {
  const query = queryWords.join("");
  const nameIndex = matchIndex(country.name, query);
  if (nameIndex === 0) return { rank: NAME_START, synonym: null };
  if (nameIndex > 0) return { rank: NAME_WORD, synonym: null };

  const matches = (text: string, part: string) => matchIndex(text, part) !== -1;
  const findSynonym = (part: string) =>
    country.synonyms.find((synonym) => matches(synonym, part));
  const synonym = findSynonym(query);
  if (synonym) return { rank: SYNONYM, synonym };

  // Last resort: "le maroc" or "emirats unis", where the words do not follow.
  const otherWords = withoutArticle(queryWords).filter(
    (word) => !matches(country.name, word),
  );
  const synonyms = otherWords.map(findSynonym);
  return synonyms.includes(undefined)
    ? null
    : { rank: SEPARATE_WORDS, synonym: synonyms[0] ?? null };
}

type SearchResult<T> = { country: T; synonym: string | null };

/** Best matches first. An empty query keeps every country in its order. */
export function searchCountries<T extends SearchableCountry>(
  countries: readonly T[],
  query: string,
): SearchResult<T>[] {
  const queryWords = toWords(query);
  if (queryWords.length === 0) {
    return countries.map((country) => ({ country, synonym: null }));
  }

  return countries
    .flatMap((country) => {
      const match = matchOf(country, queryWords);
      return match ? [{ country, ...match }] : [];
    })
    .sort(
      (a, b) =>
        a.rank - b.rank || a.country.name.localeCompare(b.country.name, "fr"),
    )
    .map(({ country, synonym }) => ({ country, synonym }));
}
