/**
 * Shared Instagram caption assembly for single-story formats (funding alert,
 * deal watch):
 *
 *   <headline, no [[ ]] markup>
 *
 *   <main text: paragraphs, 50–100 words>
 *
 *   Source(s): <names>      (Instagram captions can't link; URLs stay in the data file)
 *
 *   #hashtags
 */

import { stripAccent } from "../components/text/accent";
import { ensurePeriod, wordCount } from "./text";

export const CAPTION_WORDS = { min: 50, max: 100 } as const;

export class CaptionLengthError extends Error {
  constructor(words: number, mainText: string, fix: { short: string; long: string }) {
    super(
      `Caption main text has ${words} words; it must be ${CAPTION_WORDS.min}–${CAPTION_WORDS.max}. ${words < CAPTION_WORDS.min ? fix.short : fix.long}\n--- main text ---\n${mainText}`,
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
}): Caption => {
  const mainText = o.paragraphs.filter((p): p is string => Boolean(p)).join("\n\n");
  const words = wordCount(mainText);
  if (words < CAPTION_WORDS.min || words > CAPTION_WORDS.max) throw new CaptionLengthError(words, mainText, o.fix);
  const names = [...new Set(o.sourceNames)];
  const text = [
    stripAccent(o.headline),
    mainText,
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
