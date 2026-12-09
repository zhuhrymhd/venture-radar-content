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

import { REGIONS, STAGES } from "../../config/funding";
import { SECTORS } from "../../config/sectors";
import { validatePost, type Post, type Slide } from "../../carousel/schema";
import { assertCleanCopy } from "../../lib/copyGuard";
import { formatDate } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { assertNoTypedFigures, fillPlaceholders } from "../../lib/placeholders";
import { buildCaption, listJoin, type Caption } from "./caption";
import type { FundingData, parseDataFileName } from "./schema";

export const FORMAT_ID = "funding-alert";
const LABEL = "Funding alert";
const MAX_INVESTOR_NAMES = 3;

export type FundingInput = FundingData & { file: ReturnType<typeof parseDataFileName> };

export type BuiltFundingAlert = {
  postId: string;
  postDate: string;
  post: Post;
  caption: Caption;
};

export const postIdFor = (d: FundingInput) =>
  d.file.sample ? `sample-${FORMAT_ID}-${d.file.slug}` : `${d.file.date}-${FORMAT_ID}-${d.file.slug}`;

/** Samples have no post date in their file name; they use the announcement date. */
export const postDateFor = (d: FundingInput) => d.file.date ?? d.round.announcedDate;

/** "A, B, C + 2 more" so long investor lists fit the fact row. */
const investorList = (names: readonly string[]) =>
  names.length > MAX_INVESTOR_NAMES
    ? `${names.slice(0, MAX_INVESTOR_NAMES).join(", ")} + ${names.length - MAX_INVESTOR_NAMES} more`
    : names.join(", ");

/** Official sources first; names sharing a date are grouped: "A; B, 9 Dec 2026". */
const sourceLine = (d: FundingData) => {
  const sorted = [...d.sources].sort((a, b) => (a.type === b.type ? 0 : a.type === "official" ? -1 : 1));
  const groups: { date: string; names: string[] }[] = [];
  for (const s of sorted) {
    const g = groups.find((x) => x.date === s.date);
    if (g) {
      if (!g.names.includes(s.name)) g.names.push(s.name);
    } else groups.push({ date: s.date, names: [s.name] });
  }
  // Non-breaking spaces keep each date on one line.
  return groups.map((g) => `${g.names.join("; ")}, ${formatDate(g.date).replace(/ /g, "\u00A0")}`).join("; ");
};

export const buildFundingAlert = (d: FundingInput): BuiltFundingAlert => {
  const money = { amount: d.round.amount, currency: d.round.currency };
  const stage = STAGES[d.round.stage];

  // Copy must not type figures by hand: use {{amount}} / {{company}}.
  const hint = "Write {{amount}} instead of typing the amount (amounts come from round.amount + round.currency).";
  assertNoTypedFigures(d.copy.headline, "copy.headline", hint);
  if (d.copy.statement) assertNoTypedFigures(d.copy.statement, "copy.statement", hint);
  if (d.copy.highlight) assertNoTypedFigures(d.copy.highlight, "copy.highlight", hint);

  const values = { amount: formatMoney(money), company: d.company.name };
  const headline = fillPlaceholders(d.copy.headline, values, "copy.headline");
  const statement = d.copy.statement ? fillPlaceholders(d.copy.statement, values, "copy.statement") : undefined;

  const caption = buildCaption(d, headline);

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

  const facts: { label: string; value: string }[] = [{ label: "Company", value: d.company.name }];
  const leads = d.round.leadInvestors;
  if (leads.length) facts.push({ label: leads.length > 1 ? "Lead investors" : "Lead investor", value: investorList(leads) });
  if (d.round.otherInvestors.length) facts.push({ label: "Investors", value: investorList(d.round.otherInvestors) });
  facts.push({ label: "HQ", value: `${d.company.hq.city}, ${d.company.hq.country}` });
  facts.push({
    label: d.round.status === "reported" ? "Reported" : "Announced",
    value: formatDate(d.round.announcedDate),
  });

  const regionLabel = REGIONS[d.tags.region].label;
  const chips = [...d.tags.sector.slice(0, regionLabel ? 2 : 3).map((s) => SECTORS[s].label), ...(regionLabel ? [regionLabel] : [])];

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
      source: sourceLine(d),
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
        source: `Tech & Venture Radar analysis; ${listJoin([...new Set(d.sources.map((s) => s.name))].slice(0, 1))}`,
      },
    });
  }
  slides.push({ template: "Outro", props: {} });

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
