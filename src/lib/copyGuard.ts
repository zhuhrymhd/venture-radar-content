/**
 * Copy guard: banned hype words (src/config/copy.ts) in published copy.
 * Shared by every format.
 *
 * A banned word is allowed only inside a quote WITH attribution:
 *   "It is a game-changing round," said CEO Jane Doe.      → OK
 *   Jane Doe said: "It is a game-changing round."          → OK
 *   "A game-changing round" — Jane Doe, CEO                 → OK
 *   "A game-changing round."                                → FAIL (no attribution)
 *   A game-changing round.                                  → FAIL (not quoted)
 */

import { BANNED_WORDS } from "../config/copy";

export type GuardedWord = { word: string; pattern: RegExp };

export type CopyViolation = {
  field: string;
  word: string;
  match: string;
  reason: "not quoted" | "quote has no attribution";
  excerpt: string;
};

export class CopyGuardError extends Error {
  violations: CopyViolation[];
  constructor(where: string, violations: CopyViolation[]) {
    super(
      `${where}: banned words found (allowed only inside an attributed quote):\n` +
        violations
          .map((v) => `  - ${v.field}: "${v.match}" (${v.word}), ${v.reason}: …${v.excerpt}…`)
          .join("\n"),
    );
    this.name = "CopyGuardError";
    this.violations = violations;
  }
}

const QUOTE = /"([^"]*)"|“([^”]*)”/g;
const SPEECH = String.raw`(?:said|says|told|tells|wrote|writes|added|adds|explained|noted|according to)`;
/** Attribution right after the closing quote: ` said X`, `, X said`, ` — X`, ` (X)`. */
const AFTER = new RegExp(
  String.raw`^[\s,.;:]*(?:${SPEECH}\b|[—–-]\s*\p{Lu}|\(\s*\p{Lu}|\p{Lu}[\p{L}.'’-]*(?:\s+\p{Lu}[\p{L}.'’-]*){0,3}\s+${SPEECH}\b)`,
  "u",
);
/** Attribution right before the opening quote: `X said: "…"`, `according to X, "…"`. */
const BEFORE = new RegExp(String.raw`\b${SPEECH}(?:\s+[^"“”.]{1,60}?)?[,:]?\s*$`, "iu");

type Span = { start: number; end: number; attributed: boolean };

const quoteSpans = (text: string): Span[] => {
  const spans: Span[] = [];
  for (const m of text.matchAll(QUOTE)) {
    const start = m.index!;
    const end = start + m[0].length;
    const after = text.slice(end, end + 80);
    const before = text.slice(Math.max(0, start - 80), start);
    spans.push({ start, end, attributed: AFTER.test(after) || BEFORE.test(before) });
  }
  return spans;
};

const excerptAt = (text: string, index: number, length: number) =>
  text.slice(Math.max(0, index - 25), index + length + 25).replace(/\s+/g, " ");

/**
 * Returns every banned-word violation across the given fields (undefined fields
 * are skipped). `words` defaults to BANNED_WORDS; STARTUP SPOTLIGHT adds SUPERLATIVES.
 */
export const checkCopy = (fields: Record<string, string | undefined>, words: readonly GuardedWord[] = BANNED_WORDS): CopyViolation[] => {
  const out: CopyViolation[] = [];
  for (const [field, text] of Object.entries(fields)) {
    if (!text) continue;
    const spans = quoteSpans(text);
    for (const { word, pattern } of words) {
      const global = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g");
      for (const m of text.matchAll(global)) {
        const at = m.index!;
        const span = spans.find((s) => at >= s.start && at < s.end);
        if (span?.attributed) continue;
        out.push({
          field,
          word,
          match: m[0],
          reason: span ? "quote has no attribution" : "not quoted",
          excerpt: excerptAt(text, at, m[0].length),
        });
      }
    }
  }
  return out;
};

/** Throws CopyGuardError listing every violation. */
export const assertCleanCopy = (fields: Record<string, string | undefined>, where: string, words?: readonly GuardedWord[]): void => {
  const v = checkCopy(fields, words);
  if (v.length) throw new CopyGuardError(where, v);
};
