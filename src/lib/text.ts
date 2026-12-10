/** Small text helpers shared by every format's caption and validation. */

/** Words with at least one letter or digit (punctuation-only tokens don't count). */
export const wordCount = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

export const sentenceCount = (s: string) => s.split(/(?<=[.!?])\s+(?=\S)/).filter((x) => x.trim()).length;

/** "A", "A and B", "A, B and C". */
export const listJoin = (items: readonly string[]): string =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/** Adds a final period unless the text already ends a sentence. */
export const ensurePeriod = (s: string) => (/[.!?]["”’)]?$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

/** "A, B and C", or "A, B, C and others" past `max` names (captions; full lists stay in the data file). */
export const listWithOthers = (names: readonly string[], max = 3): string =>
  names.length > max ? `${names.slice(0, max).join(", ")} and others` : listJoin(names);
