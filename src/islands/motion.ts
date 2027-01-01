export const isCalm = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

export const scrollBehavior = (): ScrollBehavior =>
  isCalm() ? "auto" : "smooth";
