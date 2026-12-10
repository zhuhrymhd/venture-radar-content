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
import { assembleCaption, type Caption } from "../../lib/caption";
import { formatMoney } from "../../lib/money";
import { ensurePeriod, listJoin } from "../../lib/text";
import { selectHashtags } from "./hashtags";
import type { FundingData } from "./schema";

export { CAPTION_WORDS, CaptionLengthError, type Caption } from "../../lib/caption";
export { listJoin } from "../../lib/text";

/** Caption shows at most 3 other investors, then "and others". The full list stays on the LightFacts slide. */
export const MAX_CAPTION_INVESTORS = 3;
export const captionInvestors = (names: readonly string[]): string =>
  names.length > MAX_CAPTION_INVESTORS
    ? `${names.slice(0, MAX_CAPTION_INVESTORS).join(", ")} and others`
    : listJoin(names);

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

export const buildCaption = (d: FundingData, headline: string): Caption =>
  assembleCaption({
    headline,
    paragraphs: [
      factParagraph(d),
      `Why it matters: ${ensurePeriod(d.context.whyItMatters)}`,
      d.context.analysis ? `Our read: ${ensurePeriod(d.context.analysis.body)}` : null,
    ],
    sourceNames: d.sources.map((s) => s.name),
    hashtags: selectHashtags({ stage: d.round.stage, sectors: d.tags.sector, region: d.tags.region }),
    fix: {
      short: "Add context (useOfFunds, a fuller whyItMatters or analysis).",
      long: "Shorten oneLiner, useOfFunds, whyItMatters or analysis.body.",
    },
  });
