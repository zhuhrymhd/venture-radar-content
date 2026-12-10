/**
 * DEAL WATCH builder: validated data → carousel post JSON + caption.
 *
 *   DarkHero      label "Deal watch", headline, highlight = "<deal type> · <status>"
 *   DarkStatement only if copy.statement (headline, highlight, body = stated rationale)
 *   LightFacts    BigNumber = value with its figure type ("Deal value", "Raised in IPO",
 *                 "Valuation"), or "Undisclosed"; fact rows by deal type; source line
 *   LightText     "Analysis", only if context.analysis
 *   Outro         tagline from DEAL_OUTRO_TAGLINE
 *
 * Pure (no file access): scripts/deal.mts handles files, the log and rendering.
 */

import { DEAL_OUTRO_TAGLINE, DEAL_TYPES, figureLabel, FIGURES_BY_TYPE } from "../../config/deals";
import type { Slide } from "../../carousel/schema";
import { formatDate } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { sourceLine } from "../../lib/sourceLine";
import { analysisSlide, assertStoryCopyClean, fillStoryCopy, nameList, storyChips, storyPost, storyPostId, type BuiltStory } from "../../lib/story";
import { buildDealCaption, statusLabel } from "./caption";
import type { DealData, DealInput } from "./schema";

export const FORMAT_ID = "deal-watch";
const LABEL = "Deal watch";
export type BuiltDeal = BuiltStory;

export const postIdFor = (d: DealInput) => storyPostId(FORMAT_ID, d.file);

/** Samples have no post date in their file name; they use the latest deal date. */
export const postDateFor = (d: DealInput) => d.file.date ?? d.completedDate?.date ?? d.listingDate ?? d.announcedDate;

/** Label under the BigNumber: the figure type, or the deal type's usual figure when undisclosed. */
export const moneyLabelFor = (d: DealData) =>
  figureLabel(d.value === "undisclosed" ? FIGURES_BY_TYPE[d.dealType][0] : d.value.figure, d.dealType);

/** Fact rows by deal type (2–5). */
export const factRows = (d: DealData): { label: string; value: string }[] => {
  const dated = { label: d.reported ? "Reported" : "Announced", value: formatDate(d.announcedDate) };
  const status = { label: "Status", value: statusLabel(d) };
  const close = d.expectedClose ? [{ label: "Expected close", value: d.expectedClose.text }] : [];
  // Completed deals keep "Announced" and add the completion date when a source states it.
  const completed = d.completedDate ? [{ label: "Completed", value: formatDate(d.completedDate.date) }] : [];
  switch (d.dealType) {
    case "acquisition":
    case "merger":
      return [
        { label: d.dealType === "merger" ? "Merging with" : "Acquirer", value: d.parties.acquirer!.name },
        { label: d.dealType === "merger" ? "Company" : "Target", value: d.parties.target!.name },
        status,
        dated,
        ...completed,
        ...close,
      ];
    case "ipo":
    case "spac":
      return [
        { label: "Exchange", value: d.parties.exchange! },
        ...(d.parties.ticker ? [{ label: "Ticker", value: d.parties.ticker }] : []),
        status,
        d.listingDate ? { label: "Listing date", value: formatDate(d.listingDate) } : dated,
        ...completed,
        ...(d.listingDate ? [] : close),
      ].slice(0, 5);
    case "secondary-sale":
      return [
        { label: d.parties.sellers!.length > 1 ? "Sellers" : "Seller", value: nameList(d.parties.sellers!) },
        { label: d.parties.buyers!.length > 1 ? "Buyers" : "Buyer", value: nameList(d.parties.buyers!) },
        status,
        dated,
        ...completed,
        ...close,
      ];
  }
};

export const buildDeal = (d: DealInput): BuiltDeal => {
  const values: Record<string, string> = {};
  if (d.parties.acquirer) values.acquirer = d.parties.acquirer.name;
  if (d.parties.target) values.target = d.parties.target.name;
  if (d.parties.company) values.company = d.parties.company.name;
  if (d.value !== "undisclosed") values.value = formatMoney(d.value);
  const hint = "Write {{value}} instead of typing the figure (it comes from value.amount + value.currency).";
  const { headline, statement } = fillStoryCopy(d.copy, values, hint);

  const caption = buildDealCaption(d, headline);
  assertStoryCopyClean({ headline, statement, highlight: d.copy.highlight, analysis: d.context.analysis, caption: caption.text });

  // Chips: sectors, then every region (a cross-border deal shows both); max 3.
  const chips = storyChips(d.tags.sector, d.tags.region);

  const slides: Slide[] = [
    { template: "DarkHero", props: { label: LABEL, headline, highlight: `${DEAL_TYPES[d.dealType].label} · ${statusLabel(d)}` } },
  ];
  if (statement && d.copy.highlight && d.context.rationale) {
    slides.push({ template: "DarkStatement", props: { headline: statement, highlight: d.copy.highlight, body: d.context.rationale.text } });
  }
  slides.push({
    template: "LightFacts",
    props: {
      label: LABEL,
      chips,
      ...(d.value === "undisclosed"
        ? { figureText: "Undisclosed" as const }
        : { money: { amount: d.value.amount, currency: d.value.currency } }),
      moneyLabel: moneyLabelFor(d),
      facts: factRows(d),
      source: sourceLine(d.sources),
    },
  });
  if (d.context.analysis) slides.push(analysisSlide(d.context.analysis, d.sources));
  slides.push({ template: "Outro", props: { tagline: DEAL_OUTRO_TAGLINE } });

  return storyPost({ postId: postIdFor(d), postDate: postDateFor(d), formatId: FORMAT_ID, caption, sources: d.sources, slides });
};
