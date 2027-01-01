// What a visitor keeps in the browser. Changing one of these formats unchecks
// the boxes of everyone.

/** One entry of the browser for each country. */
export function checklistKey(code: string): string {
  return `checklist:${code}`;
}

/** The title, not the position: a new item does not move the others. */
export function itemKey(kind: "steps" | "documents", title: string): string {
  return `${kind}:${title}`;
}

export function writeChecked(items: string[]): string {
  return JSON.stringify(items);
}

/** Anything unreadable counts as nothing checked. */
export function readChecked(saved: string | null): ReadonlySet<string> {
  try {
    const items: unknown = JSON.parse(saved ?? "[]");
    if (!Array.isArray(items)) return new Set();
    return new Set(items.filter((item) => typeof item === "string"));
  } catch {
    return new Set();
  }
}

/** "3 sur 10 prêts" */
export function describeProgress(done: number, total: number): string {
  return `${done} sur ${total} ${total > 1 ? "prêts" : "prêt"}`;
}
