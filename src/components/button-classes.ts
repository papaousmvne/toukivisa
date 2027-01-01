// The 2 px at the top center the text, which sits high in Overpass.
const BASE =
  "cursor-pointer justify-center gap-2.5 rounded border-thin border-ink px-4.5 pt-0.5 text-center font-bold";

/** The look of a button, for a link as for a real button. */
export const BUTTON_CLASSES = {
  primary: `${BASE} min-h-14 bg-ink text-row text-background`,
  secondary: `${BASE} min-h-12 text-secondary text-ink`,
};
