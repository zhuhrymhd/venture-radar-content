/**
 * Shared Instagram caption assembly for single-story formats (funding alert,
 * deal watch, vc movement, startup spotlight):
 *
 *   <headline, no [[ ]] markup>
 *
 *   <main text: paragraphs, 50–100 words; spotlights 50–120>
 *
 *   Disclosure: <text>      (only when given; not counted)
 *
 *   Source(s): <names>      (Instagram captions can't link; URLs stay in the data file)
 *
 *   #hashtags
 */

import { stripAccent } from "../components/text/accent";
import { ensurePeriod, wordCount } from "./text";

export const CAPTION_WORDS = { min: 50, max: 100 } as const;

export type WordRange = { readonly min: number; readonly max: number };

export class CaptionLengthError extends Error {
  constructor(words: number, mainText: string, fix: { short: string; long: string }, range: WordRange = CAPTION_WORDS) {
    super(
      `Caption main text has ${words} words; it must be ${range.min}–${range.max}. ${words < range.min ? fix.short : fix.long}\n--- main text ---\n${mainText}`,
    );
    this.name = "CaptionLengthError";
  }
}

export type Caption = { text: string; mainText: string; words: number; hashtags: string[] };

/** Joins paragraphs, enforces the word range, adds the sources line and hashtags. */
export const assembleCaption = (o: {
  headline: string;
  paragraphs: readonly (string | null | undefined)[];
  sourceNames: readonly string[];
  hashtags: string[];
  fix: { short: string; long: string };
  /** Main-text word range (default 50–100). */
  words?: WordRange;
  /** "Disclosure: …" line after the main text (not counted). */
  disclosure?: string;
}): Caption => {
  const range = o.words ?? CAPTION_WORDS;
  const mainText = o.paragraphs.filter((p): p is string => Boolean(p)).join("\n\n");
  const words = wordCount(mainText);
  if (words < range.min || words > range.max) throw new CaptionLengthError(words, mainText, o.fix, range);
  const names = [...new Set(o.sourceNames)];
  const text = [
    stripAccent(o.headline),
    mainText,
    ...(o.disclosure ? [`Disclosure: ${ensurePeriod(o.disclosure)}`] : []),
    `${names.length > 1 ? "Sources" : "Source"}: ${names.join("; ")}`,
    o.hashtags.join(" "),
  ].join("\n\n");
  return { text: `${text}\n`, mainText, words, hashtags: o.hashtags };
};

/** Facts first, then "Why it matters:" (sourced fact), then "Our read:" (analysis, if any). Never mixed. */
export const storyParagraphs = (facts: string, context: { whyItMatters: string; analysis?: { body: string } }) => [
  facts,
  `Why it matters: ${ensurePeriod(context.whyItMatters)}`,
  context.analysis ? `Our read: ${ensurePeriod(context.analysis.body)}` : null,
];
