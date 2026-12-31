export const REGIMES = [
  "visa_free",
  "visa_on_arrival",
  "online_authorization",
  "e_visa",
  "embassy_visa",
  "entry_refused",
] as const;

export type Regime = (typeof REGIMES)[number];
