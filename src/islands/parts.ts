/** The parts of a page that a script uses, marked by "data-list". */
export function all<T extends Element = HTMLElement>(part: string): T[] {
  return [...document.querySelectorAll<T>(`[data-list="${part}"]`)];
}

export function one<T extends Element = HTMLElement>(part: string): T {
  const [element] = all<T>(part);
  if (!element) throw new Error(`The page has no "${part}"`);
  return element;
}
