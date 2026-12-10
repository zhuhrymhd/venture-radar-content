/**
 * Instagram caption for a deal (same shape and rules as funding alerts:
 * headline, 50–100 words of main text, sources line, curated hashtags).
 *
 * The fact paragraph states the status in plain words:
 *   announced         "Acme has agreed to acquire Beta for $450M."
 *   pending-approval  "… The deal is awaiting approval."
 *   completed         "Acme has completed the acquisition of Beta for $450M."
 *   listed            "Corvid has listed on Nasdaq Stockholm under the ticker CRVD, raising $120M in its IPO."
 *   withdrawn         "Acme has withdrawn from its planned acquisition of Beta."
 * No disclosed value → "for an undisclosed amount". Reported deals add "reportedly".
 */

import { DEAL_TYPES, DEAL_HASHTAGS, DEAL_STATUSES } from "../../config/deals";
import { REGIONS } from "../../config/funding";
import { SECTORS } from "../../config/sectors";
import { assembleCaption, type Caption } from "../../lib/caption";
import { pickHashtags } from "../../lib/hashtags";
import { formatMoney } from "../../lib/money";
import { ensurePeriod, listJoin } from "../../lib/text";
import { subjectOf, type DealData } from "./schema";

/** "has", "has reportedly". */
const has = (d: DealData, plural = false) => `${plural ? "have" : "has"}${d.reported ? " reportedly" : ""}`;

const valueText = (d: DealData) => (d.value === "undisclosed" ? null : formatMoney(d.value));

/** " for $450M" / " for an undisclosed amount" (deal value). */
const forPrice = (d: DealData) => {
  const v = valueText(d);
  return v ? ` for ${v}` : " for an undisclosed amount";
};

const awaiting = (d: DealData) => (d.status === "pending-approval" ? " The deal is awaiting approval." : "");

const acquisitionSentence = (d: DealData): string => {
  const a = d.parties.acquirer!.name;
  const t = d.parties.target!.name;
  const merger = d.dealType === "merger";
  switch (d.status) {
    case "completed":
      return merger ? `${a} ${has(d)} completed its merger with ${t}${forPrice(d)}.` : `${a} ${has(d)} completed the acquisition of ${t}${forPrice(d)}.`;
    case "withdrawn": {
      const v = valueText(d);
      return `${a} ${has(d)} withdrawn from its planned ${merger ? "merger with" : "acquisition of"} ${t}${v ? `, a deal valued at ${v}` : ""}.`;
    }
    default:
      return `${a} ${has(d)} agreed to ${merger ? "merge with" : "acquire"} ${t}${forPrice(d)}.${awaiting(d)}`;
  }
};

const listingSentence = (d: DealData): string => {
  const c = d.parties.company!.name;
  const ex = d.parties.exchange!;
  const ticker = d.parties.ticker ? ` under the ticker ${d.parties.ticker}` : "";
  const v = valueText(d);
  const fig = d.value === "undisclosed" ? null : d.value.figure;
  const spac = d.dealType === "spac";
  const spacName = d.parties.spacName ?? "a special purpose acquisition company (SPAC)";
  // Forward-looking figures (not listed yet) vs achieved ones.
  const planned = !v ? "" : fig === "amountRaised" ? `, aiming to raise ${v}` : `, seeking a valuation of ${v}`;
  const done = !v ? "" : fig === "amountRaised" ? `, raising ${v}` : ` at a valuation of ${v}`;
  switch (d.status) {
    case "listed":
      return `${c} ${has(d)} listed on ${ex}${ticker}${spac ? ` after its merger with ${spacName}` : ""}${done}${!spac && fig === "amountRaised" ? " in its IPO" : ""}.`;
    case "completed": // spac only
      return `${c} ${has(d)} completed its merger with ${spacName} to list on ${ex}${ticker}${done}.`;
    case "withdrawn":
      return spac ? `${c} ${has(d)} withdrawn from its planned SPAC merger with ${spacName}.` : `${c} ${has(d)} withdrawn its planned IPO on ${ex}.`;
    case "pending-approval":
      return spac
        ? `${c} ${has(d)} agreed to go public on ${ex} through a merger with ${spacName}${planned}. The deal is awaiting approval.`
        : `${c} ${has(d)} filed to list on ${ex}${ticker}${planned}. The listing is awaiting approval.`;
    default:
      return spac
        ? `${c} ${has(d)} agreed to go public on ${ex} through a merger with ${spacName}${planned}.`
        : `${c} ${has(d)} announced plans to list on ${ex}${ticker}${planned}.`;
  }
};

const secondarySentence = (d: DealData): string => {
  const c = d.parties.company!.name;
  const sellers = d.parties.sellers!;
  const buyers = d.parties.buyers!;
  const plural = sellers.length > 1;
  const v = valueText(d);
  const price = !v ? " for an undisclosed amount" : d.value !== "undisclosed" && d.value.figure === "valuation" ? ` in a deal that values ${c} at ${v}` : ` for ${v}`;
  switch (d.status) {
    case "completed":
      return `${listJoin(sellers)} ${has(d, plural)} sold shares in ${c} to ${listJoin(buyers)}${price}.`;
    case "withdrawn":
      return `${listJoin(sellers)} ${has(d, plural)} withdrawn from the planned sale of shares in ${c} to ${listJoin(buyers)}.`;
    default:
      return `${listJoin(sellers)} ${has(d, plural)} agreed to sell shares in ${c} to ${listJoin(buyers)}${price}.${awaiting(d)}`;
  }
};

/** First sentence(s): who does what, at which status, for how much. */
export const dealSentence = (d: DealData): string =>
  d.dealType === "acquisition" || d.dealType === "merger"
    ? acquisitionSentence(d)
    : d.dealType === "secondary-sale"
      ? secondarySentence(d)
      : listingSentence(d);

export const factParagraph = (d: DealData): string => {
  const s = subjectOf(d);
  const closing = d.expectedClose
    ? d.dealType === "ipo"
      ? `The listing is expected in ${d.expectedClose.text}.`
      : `The deal is expected to close in ${d.expectedClose.text}.`
    : null;
  const where =
    d.parties.acquirer
      ? `Based in ${s.hq.city}, ${s.hq.country}, ${s.name} ${s.oneLiner}. ${d.parties.acquirer.name} is based in ${d.parties.acquirer.hq.city}, ${d.parties.acquirer.hq.country}.`
      : `Based in ${s.hq.city}, ${s.hq.country}, the company ${s.oneLiner}.`;
  return [dealSentence(d), closing, where, d.context.rationale ? ensurePeriod(d.context.rationale.text) : null]
    .filter(Boolean)
    .join(" ");
};

/**
 * 5–8 curated hashtags: deal type → (startup exits: #Exit, #VentureCapital) →
 * 1st sector tags → (startup exits: 1st region tags) → 2nd sector tags → general.
 * Region tags are startup-ecosystem tags (#EuropeanStartups), so they are only
 * used when a startup is the one being bought or listed.
 */
export const selectDealHashtags = (d: Pick<DealData, "dealType" | "tags" | "startupExit">): string[] => {
  const sectorTags = d.tags.sector.map((s) => SECTORS[s].hashtags as readonly string[]);
  const regionTags = d.startupExit ? d.tags.region.map((r) => REGIONS[r].hashtags as readonly string[]) : [];
  return pickHashtags({
    ordered: [
      ...DEAL_TYPES[d.dealType].hashtags,
      ...(d.startupExit ? DEAL_HASHTAGS.startupExit : []),
      ...sectorTags.map((t) => t[0]),
      ...regionTags.map((t) => t[0]),
      ...sectorTags.flatMap((t) => t.slice(1)),
      ...regionTags.flatMap((t) => t.slice(1)),
    ],
    general: DEAL_HASHTAGS.general,
    min: DEAL_HASHTAGS.min,
    max: DEAL_HASHTAGS.max,
  });
};

export const buildDealCaption = (d: DealData, headline: string): Caption =>
  assembleCaption({
    headline,
    paragraphs: [
      factParagraph(d),
      `Why it matters: ${ensurePeriod(d.context.whyItMatters)}`,
      d.context.analysis ? `Our read: ${ensurePeriod(d.context.analysis.body)}` : null,
    ],
    sourceNames: d.sources.map((s) => s.name),
    hashtags: selectDealHashtags(d),
    fix: {
      short: "Add context (a stated rationale, a fuller whyItMatters or analysis).",
      long: "Shorten oneLiner, rationale, whyItMatters or analysis.body.",
    },
  });

export const statusLabel = (d: DealData) => DEAL_STATUSES[d.status].label;
