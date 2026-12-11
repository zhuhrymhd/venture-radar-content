/**
 * VC MOVEMENT builder: validated data → carousel post JSON + caption.
 *
 *   DarkHero      label "VC movement", headline, highlight = size type in plain words
 *                 ("Final close", "First close", "Target size"; "New CVC fund" for a
 *                 corporate VC launching a fund)
 *   DarkStatement only if copy.statement (headline, highlight, body = stated strategy)
 *   LightFacts    BigNumber = fund size labelled with its size type, or "Undisclosed";
 *                 rows: firm, fund, stage / sector / region focus, ticket size (if
 *                 stated), close date (if stated) or announced date; chip = firm type
 *   LightText     "Analysis", only if context.analysis
 *   Outro         tagline from FUND_OUTRO_TAGLINE
 *
 * Pure (no file access): scripts/fund.mts handles files, the log and rendering.
 */

import { CLOSE_SIZE_TYPES, FIRM_TYPES, FUND_OUTRO_TAGLINE, FUND_STAGES, NEW_CVC_HERO, SIZE_TYPES } from "../../config/funds";
import { SECTORS } from "../../config/sectors";
import type { Slide } from "../../carousel/schema";
import { formatDate } from "../../lib/dates";
import { sourceLine } from "../../lib/sourceLine";
import { analysisSlide, assertStoryCopyClean, fillStoryCopy, storyPost, storyPostId, type BuiltStory } from "../../lib/story";
import { buildFundCaption, regionLabel, sizeText, ticketText } from "./caption";
import type { FundData, FundInput } from "./schema";

export const FORMAT_ID = "vc-movement";
const LABEL = "VC movement";

export type BuiltFund = BuiltStory;

export const postIdFor = (d: FundInput) => storyPostId(FORMAT_ID, d.file);

/** Samples have no post date in their file name; they use the announcement date. */
export const postDateFor = (d: FundInput) => d.file.date ?? d.announcedDate;

/** BigNumber label: the size type ("Final close", "Target", "First close", "Hard cap", "Commitment"). */
export const moneyLabelFor = (d: Pick<FundData, "sizeType">) => SIZE_TYPES[d.sizeType].label;

/** Slide 1 highlight: the size type, or "New CVC fund" when a corporate VC launches a fund. */
export const heroHighlightFor = (d: Pick<FundData, "sizeType" | "firm">) =>
  d.firm.type === "cvc" && !CLOSE_SIZE_TYPES.includes(d.sizeType) ? NEW_CVC_HERO : SIZE_TYPES[d.sizeType].hero;

/** Fact rows (5–7). */
export const factRows = (d: FundData): { label: string; value: string }[] => [
  { label: "Firm", value: d.firm.name },
  { label: "Fund", value: d.fund.name },
  { label: "Stage focus", value: d.focus.stages.map((s) => FUND_STAGES[s].label).join(", ") },
  { label: "Sector focus", value: d.focus.sectors.length ? d.focus.sectors.map((s) => SECTORS[s].label).join(", ") : "Sector-agnostic" },
  { label: "Region focus", value: d.focus.regions.length ? d.focus.regions.map(regionLabel).join(", ") : "Not stated" },
  ...(d.focus.ticketSize ? [{ label: "Ticket size", value: ticketText(d.focus.ticketSize) }] : []),
  d.closeDate
    ? { label: "Close date", value: formatDate(d.closeDate.date) }
    : { label: d.reported ? "Reported" : "Announced", value: formatDate(d.announcedDate) },
];

export const buildFund = (d: FundInput): BuiltFund => {
  const values: Record<string, string> = { firm: d.firm.name, fund: d.fund.name };
  const size = sizeText(d);
  if (size) values.size = size;
  const hint = "Write {{size}} instead of typing the figure (it comes from fund.size).";
  const { headline, statement } = fillStoryCopy(d.copy, values, hint);

  const caption = buildFundCaption(d, headline);
  assertStoryCopyClean({ headline, statement, highlight: d.copy.highlight, analysis: d.context.analysis, caption: caption.text });

  const slides: Slide[] = [{ template: "DarkHero", props: { label: LABEL, headline, highlight: heroHighlightFor(d) } }];
  if (statement && d.copy.highlight && d.context.strategy) {
    slides.push({ template: "DarkStatement", props: { headline: statement, highlight: d.copy.highlight, body: d.context.strategy.text } });
  }
  slides.push({
    template: "LightFacts",
    props: {
      label: LABEL,
      chips: [FIRM_TYPES[d.firm.type].label],
      ...(d.fund.size === "undisclosed" ? { figureText: "Undisclosed" as const } : { money: d.fund.size }),
      moneyLabel: moneyLabelFor(d),
      facts: factRows(d),
      source: sourceLine(d.sources),
    },
  });
  if (d.context.analysis) slides.push(analysisSlide(d.context.analysis, d.sources));
  slides.push({ template: "Outro", props: { tagline: FUND_OUTRO_TAGLINE } });

  return storyPost({ postId: postIdFor(d), postDate: postDateFor(d), formatId: FORMAT_ID, caption, sources: d.sources, slides });
};
