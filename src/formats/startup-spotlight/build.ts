/**
 * STARTUP SPOTLIGHT builder: validated data → carousel post JSON + caption.
 *
 *   DarkHero      label "Startup spotlight", headline, highlight = the hook in a few words
 *   DarkStatement the problem: headline = copy.statement, optional highlight, body = problem
 *   LightText     "How it works": headline = solution, body = business model (facts)
 *   LightFacts    BigNumber = total raised to date (only if a source states it; otherwise
 *                 no big number and the rows start under the label); rows: Founded, HQ,
 *                 Founders (unless there is a Founders slide), Last round (if any),
 *                 Raised to date "Not disclosed" (no total), Markets, Notable customers
 *                 (if any), Team (employees, if no Founders slide); chips = sectors
 *   LightFacts    "Founders", only when a founder background is sourced: one row per
 *                 founder (role · name, background) + Team (employees, if stated)
 *   LightText     "Analysis": whyWatch (opinion)
 *   Outro         tagline + disclosure line when disclosure.relationship
 *
 * At most 7 slides. Copy guard: hype words AND unattributed superlatives.
 * Pure (no file access): scripts/spotlight.mts handles files, the logs and rendering.
 */

import { BANNED_WORDS, SUPERLATIVES } from "../../config/copy";
import { STAGES } from "../../config/funding";
import { SECTORS } from "../../config/sectors";
import { SPOTLIGHT_MAX_SLIDES, SPOTLIGHT_OUTRO_TAGLINE } from "../../config/spotlight";
import type { Slide } from "../../carousel/schema";
import { assertCleanCopy } from "../../lib/copyGuard";
import { formatMoney } from "../../lib/money";
import { sourceLine } from "../../lib/sourceLine";
import { analysisSlide, fillStoryCopy, nameList, storyPost, storyPostId, type BuiltStory } from "../../lib/story";
import { assertNoTypedFigures } from "../../lib/placeholders";
import { regionLabel } from "../../lib/wording";
import { buildSpotlightCaption, monthYear, totalRaisedText } from "./caption";
import { spotlightPostDate, type SpotlightData, type SpotlightInput } from "./schema";

export const FORMAT_ID = "startup-spotlight";
export const LABEL = "Startup spotlight";
export const MONEY_LABEL = "Raised to date";

export type BuiltSpotlight = BuiltStory;

export const postIdFor = (d: SpotlightInput) => storyPostId(FORMAT_ID, d.file);

/** Unique sources by index, in the order given (for a slide's source line). */
const sourcesAt = (d: SpotlightData, idx: (number | undefined)[]) =>
  [...new Set(idx.filter((i): i is number => i !== undefined))].map((i) => d.sources[i]);

type Row = { label: string; value: string };

/** The Founders slide exists only when at least one founder background is sourced. */
export const hasFoundersSlide = (d: Pick<SpotlightData, "company">) => d.company.founders.some((f) => f.background);

/** "45 employees", "45 employees, per the company" (company-only source). */
const teamRow = (d: SpotlightData): Row | null =>
  d.company.employees
    ? { label: "Team", value: `${d.company.employees.count} employees${d.sources[d.company.employees.source]?.type === "company" ? ", per the company" : ""}` }
    : null;

/** Fits the fact-row label column (one line, uppercase); longer roles move into the value. */
const ROLE_LABEL_MAX = 14;

/** Founders slide rows: "CEO | Eva Janssen, a former radiologist", then Team; at least 2 rows (Founded as filler). */
export const founderRows = (d: SpotlightData): Row[] => {
  const rows: Row[] = d.company.founders.map((f) => {
    const short = f.role.length <= ROLE_LABEL_MAX;
    const who = short ? f.name : `${f.name} (${f.role})`;
    return { label: short ? f.role : "Co-founder", value: f.background ? `${who}, ${f.background.text}` : who };
  });
  const team = teamRow(d);
  if (team) rows.push(team);
  if (rows.length < 2) rows.push({ label: "Founded", value: String(d.company.foundedYear) });
  return rows;
};

/** Fact rows (4–7). */
export const factRows = (d: SpotlightData): Row[] => {
  const c = d.company;
  const r = d.funding?.lastRound;
  const founders = c.founders.length > 3 ? nameList(c.founders.map((f) => f.name)) : c.founders.map((f) => `${f.name} (${f.role})`).join(", ");
  const withFoundersSlide = hasFoundersSlide(d);
  const team = withFoundersSlide ? null : teamRow(d);
  const rows: Row[] = [
    { label: "Founded", value: String(c.foundedYear) },
    { label: "HQ", value: `${c.hq.city}, ${c.hq.country}` },
    ...(withFoundersSlide ? [] : [{ label: c.founders.length > 1 ? "Founders" : "Founder", value: founders }]),
    ...(r
      ? [{ label: "Last round", value: [STAGES[r.stage].label, r.amount === "undisclosed" ? "Undisclosed" : formatMoney(r.amount), monthYear(r.date)].join(" · ") }]
      : []),
    ...(d.funding?.totalRaised ? [] : [{ label: MONEY_LABEL, value: "Not disclosed" }]),
    { label: "Markets", value: d.markets.countries ? nameList(d.markets.countries) : d.markets.regions.map(regionLabel).join(", ") },
    ...(d.traction?.customers ? [{ label: "Notable customers", value: nameList(d.traction.customers.names) }] : []),
    ...(team ? [team] : []),
  ];
  if (rows.length > 7) {
    throw new Error(`The facts slide would have ${rows.length} rows (max 7): leave out company.employees or traction.customers, or add a sourced founder background (team size then moves to the Founders slide).`);
  }
  return rows;
};

/** Copy guard over everything we write: hype words and unattributed superlatives. */
export const assertSpotlightCopyClean = (d: SpotlightData, copy: { headline: string; statement: string }, caption: string) =>
  assertCleanCopy(
    {
      "copy.headline": copy.headline,
      "copy.statement": copy.statement,
      "copy.highlight": d.copy.highlight,
      "hook.text": d.hook.text,
      "hook.highlight": d.hook.highlight,
      "problem.text": d.problem.text,
      "solution.text": d.solution.text,
      "businessModel.text": d.businessModel.text,
      ...Object.fromEntries((d.traction?.facts ?? []).map((f, i) => [`traction.facts.${i}.text`, f.text])),
      ...Object.fromEntries(d.company.founders.map((f, i) => [`company.founders.${i}.background`, f.background?.text])),
      "context.whyWatch.headline": d.context.whyWatch.headline,
      "context.whyWatch.body": d.context.whyWatch.body,
      caption,
    },
    "Copy guard (hype words and unattributed superlatives)",
    [...BANNED_WORDS, ...SUPERLATIVES],
  );

export const buildSpotlight = (d: SpotlightInput): BuiltSpotlight => {
  const values: Record<string, string> = { company: d.company.name };
  const total = totalRaisedText(d);
  if (total) values.totalRaised = total;
  const hint = "Write {{totalRaised}} instead of typing the figure (it comes from funding.totalRaised); other figures belong in the caption facts.";
  const filled = fillStoryCopy(d.copy, values, hint);
  const copy = { headline: filled.headline, statement: filled.statement! };
  assertNoTypedFigures(d.hook.highlight, "hook.highlight", hint);
  if (d.hook.text) assertNoTypedFigures(d.hook.text, "hook.text", "Funding figures come from the funding block; describe the event without typed amounts.");

  const caption = buildSpotlightCaption(d, copy.headline);
  assertSpotlightCopyClean(d, copy, caption.text);

  const slides: Slide[] = [
    { template: "DarkHero", props: { label: LABEL, headline: copy.headline, highlight: d.hook.highlight } },
    {
      template: "DarkStatement",
      props: { headline: copy.statement, ...(d.copy.highlight ? { highlight: d.copy.highlight } : {}), body: d.problem.text },
    },
    {
      template: "LightText",
      props: {
        label: "How it works",
        kind: "context",
        headline: d.solution.text,
        body: d.businessModel.text,
        source: sourceLine(sourcesAt(d, [d.solution.source, d.businessModel.source])),
      },
    },
    {
      template: "LightFacts",
      props: {
        label: LABEL,
        chips: d.markets.sectors.map((s) => SECTORS[s].label),
        ...(d.funding?.totalRaised
          ? { money: { amount: d.funding.totalRaised.amount, currency: d.funding.totalRaised.currency }, moneyLabel: MONEY_LABEL }
          : {}),
        facts: factRows(d),
        source: sourceLine(
          sourcesAt(d, [d.company.profileSource, d.funding?.totalRaised?.source, d.funding?.lastRound?.source, d.markets.source, d.traction?.customers?.source]),
        ),
      },
    },
    ...(hasFoundersSlide(d)
      ? [
          {
            template: "LightFacts" as const,
            props: {
              label: d.company.founders.length > 1 ? "Founders" : "Founder",
              facts: founderRows(d),
              source: sourceLine(
                sourcesAt(d, [d.company.profileSource, ...d.company.founders.map((f) => f.background?.source), d.company.employees?.source]),
              ),
            },
          },
        ]
      : []),
    analysisSlide(d.context.whyWatch, d.sources),
    {
      template: "Outro",
      props: { tagline: SPOTLIGHT_OUTRO_TAGLINE, ...(d.disclosure.relationship ? { disclosure: d.disclosure.text! } : {}) },
    },
  ];
  if (slides.length > SPOTLIGHT_MAX_SLIDES) throw new Error(`A spotlight has at most ${SPOTLIGHT_MAX_SLIDES} slides (built ${slides.length}).`);

  return storyPost({ postId: postIdFor(d), postDate: spotlightPostDate(d), formatId: FORMAT_ID, caption, sources: d.sources, slides });
};
