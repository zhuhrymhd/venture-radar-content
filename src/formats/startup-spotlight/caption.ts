/**
 * Instagram caption for a startup spotlight (same shape as the other formats:
 * headline, main text, sources line, curated hashtags; profiles get 50–120
 * words). Facts first, company claims attributed (the data file's texts carry
 * the attribution; generated sentences add it for company-only sources), then
 * "Our read:" for the analysis, then the disclosure line when there is one.
 *
 *   ¶1 hook (the round, or hook.text) · founded / founders / HQ · employees · funding
 *      (markets, HQ, founders and funding are profile facts and need no attribution)
 *   ¶2 problem · solution · business model · traction · customers · markets · competitors
 *   ¶3 Our read: whyWatch.body
 */

import { GLOBAL_REGION, REGIONS, STAGES } from "../../config/funding";
import { SECTORS } from "../../config/sectors";
import { SPOTLIGHT_CAPTION_WORDS, SPOTLIGHT_HASHTAGS } from "../../config/spotlight";
import { assembleCaption, type Caption } from "../../lib/caption";
import { formatDate } from "../../lib/dates";
import { pickHashtags } from "../../lib/hashtags";
import { formatMoney } from "../../lib/money";
import { ensurePeriod, listJoin, listWithOthers } from "../../lib/text";
import { countryPhrase, regionPhrase } from "../../lib/wording";
import type { SpotlightData } from "./schema";

/** "Dec 2026" (fact rows). */
export const monthYear = (iso: string) => formatDate(iso).split(" ").slice(1).join(" ");

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "December 2026" (running text). */
export const monthYearLong = (iso: string) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;

const isCompany = (d: SpotlightData, i: number) => d.sources[i]?.type === "company";

export const totalRaisedText = (d: Pick<SpotlightData, "funding">) =>
  d.funding?.totalRaised ? formatMoney({ amount: d.funding.totalRaised.amount, currency: d.funding.totalRaised.currency }) : null;

/** "CEO Ana Lopez (a former radiologist at Erasmus MC) and CTO Ben Ko". */
export const foundersText = (d: SpotlightData) =>
  listJoin(d.company.founders.map((f) => `${f.role} ${f.name}${f.background ? ` (${f.background.text})` : ""}`));

/** The funding round as the hook: "Lumora Health raised €28M in a Series A round led by Brightwater Ventures on 2 Dec 2026." */
export const roundSentence = (d: SpotlightData): string => {
  const r = d.funding!.lastRound!;
  const stage = STAGES[r.stage].phrase;
  const lead = r.leadInvestors.length ? ` led by ${listJoin(r.leadInvestors)}` : "";
  return r.amount === "undisclosed"
    ? `${d.company.name} announced ${stage}${lead} on ${formatDate(r.date)}; the amount was not disclosed.`
    : `${d.company.name} raised ${formatMoney(r.amount)} in ${stage}${lead} on ${formatDate(r.date)}.`;
};

/** Total and (when the round isn't the hook) the latest round. */
export const fundingSentence = (d: SpotlightData): string => {
  const total = totalRaisedText(d);
  const r = d.funding?.lastRound;
  if (!r) return total ? `It has raised ${total} to date.` : "It has not disclosed any outside funding.";
  if (d.hook.type === "funding") return total ? `It has raised ${total} to date.` : "The total raised to date has not been disclosed.";
  const round = `${r.amount === "undisclosed" ? "" : `${formatMoney(r.amount)} in `}${STAGES[r.stage].phrase} in ${monthYearLong(r.date)}`;
  return total
    ? `It has raised ${total} to date, most recently ${round}.`
    : `It raised ${round}; its total funding has not been disclosed.`;
};

/** "Netherlands, Germany and Belgium" / "Europe and the Middle East" / "markets worldwide". */
export const marketsText = (d: Pick<SpotlightData, "markets">) =>
  d.markets.countries
    ? listWithOthers(d.markets.countries.map(countryPhrase))
    : d.markets.regions.includes(GLOBAL_REGION)
      ? "markets worldwide"
      : listJoin(d.markets.regions.map(regionPhrase));

export const companyParagraph = (d: SpotlightData): string => {
  const c = d.company;
  const hook = d.hook.type === "funding" ? roundSentence(d) : ensurePeriod(d.hook.text!);
  const profile = `Founded in ${c.foundedYear} by ${foundersText(d)}, ${c.name} is based in ${c.hq.city}, ${countryPhrase(c.hq.country)}.`;
  const employees = c.employees
    ? isCompany(d, c.employees.source)
      ? `The company says it has ${c.employees.count} employees.`
      : `It has ${c.employees.count} employees.`
    : null;
  return [hook, profile, employees, fundingSentence(d)].filter(Boolean).join(" ");
};

export const businessParagraph = (d: SpotlightData): string => {
  const t = d.traction;
  const customers = t?.customers
    ? `${isCompany(d, t.customers.source) ? "Customers named by the company" : "Customers"} include ${listWithOthers(t.customers.names)}.`
    : null;
  const markets = `It serves customers in ${marketsText(d)}.`;
  const comp = d.context.competitors;
  const competitors = comp ? `${d.sources[comp.source].name} names ${listJoin(comp.names)} as competitors.` : null;
  return [
    ensurePeriod(d.problem.text),
    ensurePeriod(d.solution.text),
    ensurePeriod(d.businessModel.text),
    ...(t?.facts ?? []).map((f) => ensurePeriod(f.text)),
    customers,
    markets,
    competitors,
  ]
    .filter(Boolean)
    .join(" ");
};

/**
 * 5–8 curated hashtags: #StartupSpotlight, #Startups → 1st sector tags → stage of
 * the last round → region startup tags → 2nd sector tags → general.
 */
export const selectSpotlightHashtags = (d: Pick<SpotlightData, "markets" | "funding">): string[] => {
  const sectorTags = d.markets.sectors.map((s) => SECTORS[s].hashtags as readonly string[]);
  const regionTags = d.markets.regions.map((r) => (r === GLOBAL_REGION ? [] : (REGIONS[r].hashtags as readonly string[])));
  const stage = d.funding?.lastRound ? STAGES[d.funding.lastRound.stage].hashtag : null;
  return pickHashtags({
    ordered: [
      ...SPOTLIGHT_HASHTAGS.core,
      ...sectorTags.map((t) => t[0]),
      stage,
      ...regionTags.map((t) => t[0]),
      ...sectorTags.flatMap((t) => t.slice(1)),
      ...regionTags.flatMap((t) => t.slice(1)),
    ],
    general: SPOTLIGHT_HASHTAGS.general,
    min: SPOTLIGHT_HASHTAGS.min,
    max: SPOTLIGHT_HASHTAGS.max,
  });
};

export const buildSpotlightCaption = (d: SpotlightData, headline: string): Caption =>
  assembleCaption({
    headline,
    paragraphs: [companyParagraph(d), businessParagraph(d), `Our read: ${ensurePeriod(d.context.whyWatch.body)}`],
    sourceNames: d.sources.map((s) => s.name),
    hashtags: selectSpotlightHashtags(d),
    words: SPOTLIGHT_CAPTION_WORDS,
    disclosure: d.disclosure.relationship ? d.disclosure.text : undefined,
    fix: {
      short: "Add sourced traction facts, customers or a fuller whyWatch.",
      long: "Shorten problem / solution / businessModel / whyWatch, or drop traction facts, founder backgrounds or competitors.",
    },
  });

