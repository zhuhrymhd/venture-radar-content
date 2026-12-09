/**
 * Instagram caption for a funding alert:
 *
 *   <headline, no [[ ]] markup>
 *
 *   <facts: who raised how much, from whom, what the company does, use of funds>
 *
 *   Why it matters: <factual>
 *
 *   Our read: <analysis, only if present>
 *
 *   Source: <source names>        (Instagram captions can't link; URLs stay in the data file)
 *
 *   #hashtags (5–8, curated)
 *
 * The main text (facts + why it matters + our read) must be 50–100 words.
 */

import { STAGES } from "../../config/funding";
import { stripAccent } from "../../components/text/accent";
import { formatMoney } from "../../lib/money";
import { selectHashtags } from "./hashtags";
import { wordCount, type FundingData } from "./schema";

export const CAPTION_WORDS = { min: 50, max: 100 } as const;

export class CaptionLengthError extends Error {
  constructor(words: number, mainText: string) {
    const fix =
      words < CAPTION_WORDS.min
        ? "Add context (useOfFunds, a fuller whyItMatters or analysis)."
        : "Shorten oneLiner, useOfFunds, whyItMatters or analysis.body.";
    super(
      `Caption main text has ${words} words; it must be ${CAPTION_WORDS.min}–${CAPTION_WORDS.max}. ${fix}\n--- main text ---\n${mainText}`,
    );
    this.name = "CaptionLengthError";
  }
}

/** "A", "A and B", "A, B and C". */
export const listJoin = (items: readonly string[]): string =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/** Caption shows at most 3 other investors, then "and others". The full list stays on the LightFacts slide. */
export const MAX_CAPTION_INVESTORS = 3;
export const captionInvestors = (names: readonly string[]): string =>
  names.length > MAX_CAPTION_INVESTORS
    ? `${names.slice(0, MAX_CAPTION_INVESTORS).join(", ")} and others`
    : listJoin(names);

const ensurePeriod = (s: string) => (/[.!?]["”’)]?$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

/** Fact paragraph: amount, stage, investors, what the company does, use of funds. */
export const factParagraph = (d: FundingData): string => {
  const amount = formatMoney({ amount: d.round.amount, currency: d.round.currency });
  const reported = d.round.status === "reported";
  const { stage } = d.round;
  const nonEquity = stage === "debt" || stage === "grant";
  const verb = nonEquity ? "has secured" : "has raised";
  const leads = d.round.leadInvestors;
  const others = d.round.otherInvestors;

  let lead = `${d.company.name} ${reported ? verb.replace("has ", "has reportedly ") : verb} ${amount} in ${STAGES[stage].phrase}`;
  if (leads.length) lead += nonEquity ? ` from ${listJoin(leads)}` : ` led by ${listJoin(leads)}`;
  if (others.length) lead += `, with participation from ${captionInvestors(others)}`;
  lead += ".";

  const what = `Based in ${d.company.hq.city}, ${d.company.hq.country}, the company ${d.company.oneLiner}.`;
  return [lead, what, d.context.useOfFunds ? ensurePeriod(d.context.useOfFunds) : null].filter(Boolean).join(" ");
};

export type Caption = { text: string; mainText: string; words: number; hashtags: string[] };

export const buildCaption = (d: FundingData, headline: string): Caption => {
  const paragraphs = [
    factParagraph(d),
    `Why it matters: ${ensurePeriod(d.context.whyItMatters)}`,
    d.context.analysis ? `Our read: ${ensurePeriod(d.context.analysis.body)}` : null,
  ].filter((p): p is string => Boolean(p));
  const mainText = paragraphs.join("\n\n");
  const words = wordCount(mainText);
  if (words < CAPTION_WORDS.min || words > CAPTION_WORDS.max) throw new CaptionLengthError(words, mainText);

  const names = [...new Set(d.sources.map((s) => s.name))];
  const hashtags = selectHashtags({ stage: d.round.stage, sectors: d.tags.sector, region: d.tags.region });
  const text = [
    stripAccent(headline),
    mainText,
    `${names.length > 1 ? "Sources" : "Source"}: ${names.join("; ")}`,
    hashtags.join(" "),
  ].join("\n\n");
  return { text: `${text}\n`, mainText, words, hashtags };
};
