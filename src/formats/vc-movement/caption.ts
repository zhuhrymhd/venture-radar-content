/**
 * Instagram caption for a fund announcement (same shape and rules as funding
 * alerts and deals: headline, 50–100 words of main text, sources line, curated
 * hashtags).
 *
 * The first sentence matches the size type, so a target is never reported as
 * money raised:
 *   final-close  "Northwind Ventures has closed its €300M Fund III."
 *   first-close  "Northwind Ventures has held a first close of €120M for Fund III."
 *   target       "Northwind Ventures is raising Fund III, a fund targeting €300M."
 *                (corporate VC: "Volta has launched Volta Ventures, a corporate venture fund targeting $200M.")
 *   hard-cap     "Northwind Ventures is raising Fund III, a fund with a hard cap of €400M."
 *   commitment   "Gulf Future Fund has committed $1B to its AI Infrastructure Programme."
 * No disclosed figure → the size "was not disclosed". Reported items add "reportedly".
 */

import { REGIONS } from "../../config/funding";
import { FIRM_TYPES, FUND_HASHTAGS, FUND_STAGES, GLOBAL_REGION, SIZE_TYPES } from "../../config/funds";
import { SECTORS } from "../../config/sectors";
import { assembleCaption, storyParagraphs, type Caption } from "../../lib/caption";
import { formatDate } from "../../lib/dates";
import { pickHashtags } from "../../lib/hashtags";
import { formatMoney } from "../../lib/money";
import { ensurePeriod, listJoin, listWithOthers } from "../../lib/text";
import type { FundData, FundRegion } from "./schema";

/** "Alder Peak Ventures Fund III"; the fund name alone when it already contains the firm name. */
export const fundTitle = (d: Pick<FundData, "firm" | "fund">) =>
  d.fund.name.toLowerCase().includes(d.firm.name.toLowerCase()) ? d.fund.name : `${d.firm.name} ${d.fund.name}`;

export const sizeText = (d: Pick<FundData, "fund">) => (d.fund.size === "undisclosed" ? null : formatMoney(d.fund.size));

/** The size sentence, worded for the size type. */
export const sizeSentence = (d: FundData): string => {
  const f = d.firm.name;
  const n = d.fund.name;
  const size = sizeText(d);
  const r = d.reported ? " reportedly" : "";
  switch (d.sizeType) {
    case "final-close":
      return size ? `${f} has${r} closed its ${size} ${n}.` : `${f} has${r} closed ${n}; the fund size was not disclosed.`;
    case "first-close":
      return size ? `${f} has${r} held a first close of ${size} for ${n}.` : `${f} has${r} held a first close of ${n}; the amount was not disclosed.`;
    case "target":
      if (d.firm.type === "cvc") {
        return size
          ? `${f} has${r} launched ${n}, a corporate venture fund targeting ${size}.`
          : `${f} has${r} launched ${n}, a corporate venture fund; its target size was not disclosed.`;
      }
      return size ? `${f} is${r} raising ${n}, a fund targeting ${size}.` : `${f} is${r} raising ${n}; the target size was not disclosed.`;
    case "hard-cap":
      return size ? `${f} is${r} raising ${n}, a fund with a hard cap of ${size}.` : `${f} is${r} raising ${n}; the hard cap was not disclosed.`;
    case "commitment":
      return size ? `${f} has${r} committed ${size} to ${n}.` : `${f} has${r} made an undisclosed commitment to ${n}.`;
  }
};

/** "AI and climate tech": canonical labels, lowercased unless they are acronyms or brand-cased (SaaS). */
const sectorWord = (label: string) => (/^\p{Lu}\p{Ll}*(\s|$|-)/u.test(label) ? label[0].toLowerCase() + label.slice(1) : label);

export const regionLabel = (r: FundRegion) => (r === GLOBAL_REGION ? "Global" : (REGIONS[r].label ?? "Other regions"));
/** In running text: "the Middle East". */
const regionPhrase = (r: FundRegion) => (r === "middle-east" ? "the Middle East" : r === "other" ? "other regions" : regionLabel(r));

/** "The fund will back seed and early-stage companies in AI and climate tech across Europe, with tickets of €1M–€5M." */
export const focusSentence = (d: FundData): string => {
  const subject = d.sizeType === "commitment" ? "The capital" : "The fund";
  const verb = SIZE_TYPES[d.sizeType].raising || d.sizeType === "commitment" ? "will back" : "backs";
  const { stages, sectors, regions, ticketSize } = d.focus;
  const who = stages.includes("multi-stage")
    ? "companies at every stage"
    : `${listJoin(stages.map((s) => FUND_STAGES[s].phrase))} companies`;
  const what = sectors.length ? ` in ${listJoin(sectors.map((s) => sectorWord(SECTORS[s].label)))}` : " across sectors";
  const where = regions.includes(GLOBAL_REGION)
    ? " worldwide"
    : ` ${sectors.length ? "across" : "in"} ${listJoin(regions.map(regionPhrase))}`;
  const ticket = ticketSize ? `, with tickets of ${ticketText(ticketSize)}` : "";
  return `${subject} ${verb} ${who}${what}${where}${ticket}.`;
};

export const ticketText = (t: { min: number; max: number; currency: string }) =>
  t.min === t.max
    ? formatMoney({ amount: t.min, currency: t.currency })
    : `${formatMoney({ amount: t.min, currency: t.currency })}–${formatMoney({ amount: t.max, currency: t.currency })}`;

export const factParagraph = (d: FundData): string => {
  const close = d.closeDate
    ? `The ${d.sizeType === "final-close" ? "final" : "first"} close was held on ${formatDate(d.closeDate.date)}.`
    : null;
  // A corporate VC's parent is a company, not an investor: only say where it is based.
  const firm =
    d.firm.type === "cvc"
      ? `${d.firm.name} is based in ${d.firm.hq.city}, ${d.firm.hq.country}.`
      : `${d.firm.name} is ${FIRM_TYPES[d.firm.type].phrase} based in ${d.firm.hq.city}, ${d.firm.hq.country}.`;
  const previous = d.previousFund ? `Its previous fund, ${d.previousFund.name}, was ${formatMoney(d.previousFund.size)}.` : null;
  const people = d.people
    ? `The fund is managed by ${listJoin(d.people.map((p) => (p.role ? `${p.name} (${p.role})` : p.name)))}.`
    : null;
  const lps = d.lps ? `Limited partners include ${listWithOthers(d.lps.names)}.` : null;
  const strategy = d.context.strategy ? ensurePeriod(d.context.strategy.text) : null;
  return [sizeSentence(d), close, firm, focusSentence(d), previous, people, lps, strategy].filter(Boolean).join(" ");
};

/**
 * 5–8 curated hashtags: #VentureCapital, #NewFund → firm type (#CorporateVC …) →
 * 1st sector tags → 1st region tags (funds back startups, so the startup region
 * tags fit) → 2nd sector tags → general.
 */
export const selectFundHashtags = (d: Pick<FundData, "firm" | "focus">): string[] => {
  const sectorTags = d.focus.sectors.map((s) => SECTORS[s].hashtags as readonly string[]);
  const regionTags = d.focus.regions.map((r) => (r === GLOBAL_REGION ? [] : (REGIONS[r].hashtags as readonly string[])));
  return pickHashtags({
    ordered: [
      ...FUND_HASHTAGS.core,
      FIRM_TYPES[d.firm.type].hashtag,
      ...sectorTags.map((t) => t[0]),
      ...regionTags.map((t) => t[0]),
      ...sectorTags.flatMap((t) => t.slice(1)),
      ...regionTags.flatMap((t) => t.slice(1)),
    ],
    general: FUND_HASHTAGS.general,
    min: FUND_HASHTAGS.min,
    max: FUND_HASHTAGS.max,
  });
};

export const buildFundCaption = (d: FundData, headline: string): Caption =>
  assembleCaption({
    headline,
    paragraphs: storyParagraphs(factParagraph(d), d.context),
    sourceNames: d.sources.map((s) => s.name),
    hashtags: selectFundHashtags(d),
    fix: {
      short: "Add context (a stated strategy, a fuller whyItMatters or analysis).",
      long: "Shorten the strategy, whyItMatters or analysis.body, or drop people / LPs from the data file.",
    },
  });
