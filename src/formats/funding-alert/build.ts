/**
 * FUNDING ALERT builder: validated data → carousel post JSON + caption.
 *
 *   DarkHero      label "Funding alert", headline, highlight = stage label
 *   DarkStatement only if copy.statement (headline = statement, highlight, body = whyItMatters)
 *   LightFacts    BigNumber (amount + currency), facts: company, lead investor(s),
 *                 investors, HQ, announced; body = useOfFunds; source line
 *   LightText     "Analysis", only if context.analysis
 *   Outro
 *
 * Pure (no file access): scripts/funding.ts handles files, the log and rendering.
 */

import { STAGES } from "../../config/funding";
import type { Slide } from "../../carousel/schema";
import { formatDate } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { sourceLine } from "../../lib/sourceLine";
import { analysisSlide, assertStoryCopyClean, fillStoryCopy, nameList, storyChips, storyPost, storyPostId, type BuiltStory } from "../../lib/story";
import { buildCaption } from "./caption";
import type { FundingData, parseDataFileName } from "./schema";

export const FORMAT_ID = "funding-alert";
const LABEL = "Funding alert";

export type FundingInput = FundingData & { file: ReturnType<typeof parseDataFileName> };

export type BuiltFundingAlert = BuiltStory;

export const postIdFor = (d: FundingInput) => storyPostId(FORMAT_ID, d.file);

/** Samples have no post date in their file name; they use the announcement date. */
export const postDateFor = (d: FundingInput) => d.file.date ?? d.round.announcedDate;

export const buildFundingAlert = (d: FundingInput): BuiltFundingAlert => {
  const money = { amount: d.round.amount, currency: d.round.currency };
  const stage = STAGES[d.round.stage];

  // Copy must not type figures by hand: use {{amount}} / {{company}}.
  const hint = "Write {{amount}} instead of typing the amount (amounts come from round.amount + round.currency).";
  const { headline, statement } = fillStoryCopy(d.copy, { amount: formatMoney(money), company: d.company.name }, hint);

  const caption = buildCaption(d, headline);
  assertStoryCopyClean({ headline, statement, highlight: d.copy.highlight, analysis: d.context.analysis, caption: caption.text });

  const facts: { label: string; value: string }[] = [{ label: "Company", value: d.company.name }];
  const leads = d.round.leadInvestors;
  if (leads.length) facts.push({ label: leads.length > 1 ? "Lead investors" : "Lead investor", value: nameList(leads) });
  if (d.round.otherInvestors.length) facts.push({ label: "Investors", value: nameList(d.round.otherInvestors) });
  facts.push({ label: "HQ", value: `${d.company.hq.city}, ${d.company.hq.country}` });
  facts.push({
    label: d.round.status === "reported" ? "Reported" : "Announced",
    value: formatDate(d.round.announcedDate),
  });

  const chips = storyChips(d.tags.sector, [d.tags.region]);

  const slides: Slide[] = [
    { template: "DarkHero", props: { label: LABEL, headline, highlight: stage.label } },
  ];
  if (statement && d.copy.highlight) {
    slides.push({
      template: "DarkStatement",
      props: { headline: statement, highlight: d.copy.highlight, body: d.context.whyItMatters },
    });
  }
  slides.push({
    template: "LightFacts",
    props: {
      label: LABEL,
      chips,
      money,
      moneyLabel: stage.label,
      facts,
      ...(d.context.useOfFunds ? { body: d.context.useOfFunds } : {}),
      source: sourceLine(d.sources),
    },
  });
  if (d.context.analysis) slides.push(analysisSlide(d.context.analysis, d.sources));
  slides.push({ template: "Outro", props: {} });

  return storyPost({ postId: postIdFor(d), postDate: postDateFor(d), formatId: FORMAT_ID, caption, sources: d.sources, slides });
};
