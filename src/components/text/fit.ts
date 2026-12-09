/**
 * Auto-fit: find the largest font size (max → min) at which text wraps into
 * at most `maxLines` lines within `maxWidth`. Never goes below `minSize`; if it
 * still doesn't fit, throws an error naming the text so it gets shortened.
 *
 * Uses @remotion/layout-utils measureText with our own greedy wrap, so we know
 * exactly where lines break (for staggered line animation and accent spans).
 * Must run after fonts load (see useFontsLoaded).
 */

import { measureText } from "@remotion/layout-utils";
import { toWords, type Word } from "./accent";

export type FitSpec = {
  /** Component name, for error messages. */
  component: string;
  /** Raw text, may contain [[accent]] markup. */
  text: string;
  fontFamily: string;
  fontWeight: number;
  letterSpacing?: string;
  textTransform?: "none" | "uppercase";
  fontVariantNumeric?: string;
  maxWidth: number;
  maxLines: number;
  maxSize: number;
  minSize: number;
  /** Size decrement per attempt, px. */
  step?: number;
  /**
   * Fraction of maxWidth used for measuring. A little slack absorbs sub-pixel
   * differences between measurement and real layout.
   */
  safety?: number;
  /** Extra constraint that must also hold at a size (e.g. a highlight line fits). */
  alsoFits?: (fontSize: number) => boolean;
  /** Extra text for the error message. */
  errorHint?: string;
};

export type FitResult = { fontSize: number; lines: Word[][] };

export class TextOverflowError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TextOverflowError";
  }
}

const widthOf = (spec: FitSpec, text: string, fontSize: number) =>
  measureText({
    text,
    fontFamily: spec.fontFamily,
    fontWeight: spec.fontWeight,
    fontSize,
    letterSpacing: spec.letterSpacing,
    textTransform: spec.textTransform,
    fontVariantNumeric: spec.fontVariantNumeric,
    validateFontIsLoaded: true,
  }).width;

/** Greedy wrap at one size. Returns null if a single word is wider than the box. */
export const wrapAt = (spec: FitSpec, words: Word[], fontSize: number, width: number): Word[][] | null => {
  const lines: Word[][] = [];
  let line: Word[] = [];
  for (const word of words) {
    const candidate = [...line, word].map((w) => w.text).join(" ");
    if (widthOf(spec, candidate, fontSize) <= width) {
      line.push(word);
      continue;
    }
    if (line.length === 0) return null; // one word alone overflows
    lines.push(line);
    line = [word];
    if (widthOf(spec, word.text, fontSize) > width) return null;
  }
  if (line.length) lines.push(line);
  return lines;
};

export const fitLines = (spec: FitSpec): FitResult => {
  const words = toWords(spec.text);
  if (words.length === 0) throw new TextOverflowError(`${spec.component}: text is empty.`);
  const step = spec.step ?? 1;
  const width = spec.maxWidth * (spec.safety ?? 0.98);
  for (let size = spec.maxSize; size >= spec.minSize - 1e-6; size -= step) {
    const lines = wrapAt(spec, words, size, width);
    if (lines && lines.length <= spec.maxLines && (!spec.alsoFits || spec.alsoFits(size))) {
      return { fontSize: size, lines };
    }
  }
  throw new TextOverflowError(
    `${spec.component} text does not fit: "${spec.text}" needs more than ${spec.maxLines} line(s) ` +
      `within ${Math.round(spec.maxWidth)}px even at the minimum size of ${spec.minSize}px` +
      `${spec.errorHint ? ` (${spec.errorHint})` : ""}. Shorten the text.`,
  );
};
