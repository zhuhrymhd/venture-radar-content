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
import { REGIONS } from "../../config/funding";
import { SECTORS } from "../../config/sectors";
import { validatePost, type Post, type Slide } from "../../carousel/schema";
import type { Caption } from "../../lib/caption";
import { assertCleanCopy } from "../../lib/copyGuard";
import { formatDate } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { assertNoTypedFigures, fillPlaceholders } from "../../lib/placeholders";
import { sourceLine } from "../../lib/sourceLine";
import { buildDealCaption, statusLabel } from "./caption";
import type { DealData, DealInput } from "./schema";

export const FORMAT_ID = "deal-watch";
const LABEL = "Deal watch";
const MAX_NAMES = 3;

export type BuiltDeal = { postId: string; postDate: string; post: Post; caption: Caption };

export const postIdFor = (d: DealInput) =>
  d.file.sample ? `sample-${FORMAT_ID}-${d.file.slug}` : `${d.file.date}-${FORMAT_ID}-${d.file.slug}`;

/** Samples have no post date in their file name; they use the latest deal date. */
export const postDateFor = (d: DealInput) => d.file.date ?? d.completedDate?.date ?? d.listingDate ?? d.announcedDate;

const nameList = (names: readonly string[]) =>
  names.length > MAX_NAMES ? `${names.slice(0, MAX_NAMES).join(", ")} + ${names.length - MAX_NAMES} more` : names.join(", ");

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
  const hint = "Write {{value}} instead of typing the figure (it comes from value.amount + value.currency).";
  assertNoTypedFigures(d.copy.headline, "copy.headline", hint);
  if (d.copy.statement) assertNoTypedFigures(d.copy.statement, "copy.statement", hint);
  if (d.copy.highlight) assertNoTypedFigures(d.copy.highlight, "copy.highlight", hint);

  const values: Record<string, string> = {};
  if (d.parties.acquirer) values.acquirer = d.parties.acquirer.name;
  if (d.parties.target) values.target = d.parties.target.name;
  if (d.parties.company) values.company = d.parties.company.name;
  if (d.value !== "undisclosed") values.value = formatMoney(d.value);
  const headline = fillPlaceholders(d.copy.headline, values, "copy.headline");
  const statement = d.copy.statement ? fillPlaceholders(d.copy.statement, values, "copy.statement") : undefined;

  const caption = buildDealCaption(d, headline);
  assertCleanCopy(
    {
      "copy.headline": headline,
      "copy.statement": statement,
      "copy.highlight": d.copy.highlight,
      "context.analysis.headline": d.context.analysis?.headline,
      "context.analysis.body": d.context.analysis?.body,
      caption: caption.text,
    },
    "Copy guard",
  );

  // Chips: sectors, then every region (a cross-border deal shows both); max 3.
  const regionLabels = d.tags.region.map((r) => REGIONS[r].label).filter((l): l is NonNullable<typeof l> => Boolean(l));
  const chips = [...d.tags.sector.slice(0, Math.max(1, 3 - regionLabels.length)).map((s) => SECTORS[s].label), ...regionLabels].slice(0, 3);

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
  if (d.context.analysis) {
    slides.push({
      template: "LightText",
      props: {
        label: "Analysis",
        kind: "analysis",
        headline: d.context.analysis.headline,
        body: d.context.analysis.body,
        source: `Tech & Venture Radar analysis; ${d.sources[0].name}`,
      },
    });
  }
  slides.push({ template: "Outro", props: { tagline: DEAL_OUTRO_TAGLINE } });

  const postId = postIdFor(d);
  const postDate = postDateFor(d);
  const post = validatePost({
    id: postId,
    date: postDate,
    format: FORMAT_ID,
    caption: caption.text,
    sources: d.sources.map(({ name, url, date }) => ({ name, url, date })),
    slides,
  });
  return { postId, postDate, post, caption };
};
