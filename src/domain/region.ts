export const REGIONS = [
  "africa",
  "europe",
  "middle_east",
  "asia",
  "americas",
  "oceania",
] as const;

export type Region = (typeof REGIONS)[number];
