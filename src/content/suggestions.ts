// Short names only: three of them fit on one line of a phone.
export const SUGGESTED_COUNTRIES = [
  "Maroc",
  "Turquie",
  "Tunisie",
  "Ghana",
  "Kenya",
  "Rwanda",
  "Brésil",
  "Chine",
];
export const SUGGESTED_CITIES = [
  "Dubaï",
  "Londres",
  "Istanbul",
  "Paris",
  "Abidjan",
  "Le Caire",
  "Madrid",
  "New York",
  "Milan",
  "Tokyo",
];

/** One country, then two different cities. Random gives a number below 1. */
export function pickSuggestions(random: () => number): string[] {
  const pickFrom = (names: string[]) =>
    names.splice(Math.floor(random() * names.length), 1);
  const cities = [...SUGGESTED_CITIES];

  return [
    ...pickFrom([...SUGGESTED_COUNTRIES]),
    ...pickFrom(cities),
    ...pickFrom(cities),
  ];
}
