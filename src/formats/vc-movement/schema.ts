/**
 * VC MOVEMENT input: one data file per fund announcement (new VC fund, fund
 * close, new corporate VC arm, institutional or sovereign commitment to tech
 * investing), data/funds/<YYYY-MM-DD>-<slug>.json (samples: sample-<slug>.json).
 * The slug is the firm name + the fund name ("northwind-ventures-fund-iii"; the
 * fund name alone when it already starts with the firm name). The format builds
 * the carousel and caption from this; agents never assemble slides.
 *
 * Funding rounds stay in FUNDING ALERT; M&A and exits stay in DEAL WATCH.
 */

import { z } from "zod";
import { CLOSE_SIZE_TYPES, FIRM_TYPE_IDS, FUND_STAGE_IDS, GLOBAL_REGION, SIZE_TYPE_IDS, SIZE_TYPES, SIZE_WORDING } from "../../config/funds";
import { REGION_OR_GLOBAL_IDS, type RegionOrGlobal } from "../../config/funding";
import { SECTOR_IDS } from "../../config/sectors";
import {
  checkReportedRule,
  checkSourceRefs,
  checkStoryCopy,
  currency,
  hq,
  isoDate,
  issueFor,
  names,
  slugify,
  sourced,
  sourceIndex,
  sourceSchema,
  text,
  validateStoryFile,
  type DataFileName,
} from "../../lib/dataFile";
import { sentenceCount } from "../../lib/text";

const money = z.strictObject({ amount: z.number().positive(), currency });

const unique = <T>(a: T[]) => new Set(a).size === a.length;

export const FUND_REGION_IDS = REGION_OR_GLOBAL_IDS;
export type FundRegion = RegionOrGlobal;

export const fundDataSchema = z
  .strictObject({
    /** true only for sample files (sample-*.json). Samples never enter the real fund log. */
    sample: z.boolean().optional(),
    /** Set with updateReason to post a follow-up (e.g. first close → final close) on a fund logged within 180 days. */
    isUpdate: z.boolean().optional(),
    updateReason: text.optional(),
    firm: z.strictObject({
      name: text,
      hq,
      type: z.enum(FIRM_TYPE_IDS),
      website: z.url({ protocol: /^https?$/ }).optional(),
    }),
    fund: z.strictObject({
      /** As the firm writes it, e.g. "Fund III", "Northwind Ventures III", "Volta Ventures". */
      name: text.max(40),
      /** The disclosed figure, or "undisclosed". Never typed as text. */
      size: z.union([z.literal("undisclosed"), money]),
    }),
    /** What the figure measures: target, first-close, final-close, hard-cap or commitment. Required, even when undisclosed. */
    sizeType: z.enum(SIZE_TYPE_IDS),
    /** When the firm (or its LPs / a filing) first announced this size type. */
    announcedDate: isoDate,
    /** first-close / final-close only, and only if a source states the date. */
    closeDate: z.strictObject({ date: isoDate, source: sourceIndex }).optional(),
    focus: z.strictObject({
      stages: z.array(z.enum(FUND_STAGE_IDS)).min(1).max(3).refine(unique, "Duplicate stage"),
      /** Canonical sectors (src/config/sectors.ts), most defining first. Empty = sector-agnostic. */
      sectors: z.array(z.enum(SECTOR_IDS)).max(3).refine(unique, "Duplicate sector"),
      /** Region focus; "global" only alone. */
      /** Empty = the firm doesn't state a geography ("Not stated"); never guess one from the firm's HQ. */
      regions: z.array(z.enum(FUND_REGION_IDS)).max(3).refine(unique, "Duplicate region"),
      /** Only if a source states it. */
      ticketSize: z.strictObject({ min: z.number().positive(), max: z.number().positive(), currency, source: sourceIndex }).optional(),
    }),
    /** Key partners / GPs: only names stated in a source. */
    people: z
      .array(z.strictObject({ name: text, role: text.max(40).optional(), source: sourceIndex }))
      .min(1)
      .max(4)
      .refine((a) => unique(a.map((p) => p.name.toLowerCase())), "Duplicate person")
      .optional(),
    /** Limited partners: only names confirmed in a source. Never guess. */
    lps: z.strictObject({ names: names.min(1), source: sourceIndex }).optional(),
    /** Only with a source. */
    previousFund: z.strictObject({ name: text.max(40), size: money, source: sourceIndex }).optional(),
    /** true when only media sources exist: the headline must say "reportedly". */
    reported: z.boolean().default(false),
    context: z.strictObject({
      /** The firm's own stated strategy or a quote, written as attributed fact ("Jane Doe said …"), with its source. */
      strategy: sourced.optional(),
      /** 1–2 factual sentences. */
      whyItMatters: text.refine((s) => sentenceCount(s) >= 1 && sentenceCount(s) <= 2, "whyItMatters must be 1–2 sentences."),
      /** Index (0-based) into `sources` of the source that backs whyItMatters. */
      whyItMattersSource: sourceIndex,
      /** Opinion. Becomes an "Analysis" slide and an "Our read:" paragraph. */
      analysis: z.strictObject({ headline: text, body: text }).optional(),
    }),
    copy: z.strictObject({
      /** Slide 1 headline with one [[accent]]. Placeholders: {{firm}}, {{fund}}, {{size}}. No typed figures. */
      headline: text,
      /** Optional DarkStatement slide (needs `highlight` and context.strategy, which becomes its body). */
      statement: text.optional(),
      highlight: text.max(40).optional(),
    }),
    sources: z.array(sourceSchema).min(1, "At least one source is required."),
  })
  .superRefine((d, ctx) => {
    const issue = issueFor(ctx);
    const sizeLabel = SIZE_TYPES[d.sizeType].label.toLowerCase();

    // Size and dates.
    if (d.fund.size === "undisclosed" && /\{\{\s*size\s*\}\}/.test(d.copy.headline)) {
      issue(["copy", "headline"], 'The size is "undisclosed": the headline can\'t use {{size}}.');
    }
    if (d.closeDate && !CLOSE_SIZE_TYPES.includes(d.sizeType)) {
      issue(["closeDate"], `closeDate is only for a first or final close, not a ${sizeLabel}.`);
    }
    const t = d.focus.ticketSize;
    if (t && t.min > t.max) issue(["focus", "ticketSize"], "ticketSize.min is larger than ticketSize.max.");
    if (d.focus.stages.includes("multi-stage") && d.focus.stages.length > 1) {
      issue(["focus", "stages"], '"multi-stage" stands alone; don\'t list other stages with it.');
    }
    if (d.focus.regions.includes(GLOBAL_REGION) && d.focus.regions.length > 1) {
      issue(["focus", "regions"], '"global" stands alone; don\'t list other regions with it.');
    }
    if (d.previousFund && d.previousFund.name.toLowerCase() === d.fund.name.toLowerCase()) {
      issue(["previousFund", "name"], "previousFund has the same name as this fund.");
    }

    // Copy.
    checkStoryCopy(issue, d);
    checkSizeWording(issue, d);
    if (d.copy.statement && !d.context.strategy) {
      issue(["context", "strategy"], "The statement slide shows the firm's stated strategy: add context.strategy (with its source).");
    }

    // Every stated fact points to a real source.
    checkSourceRefs(
      issue,
      [
        [["context", "whyItMattersSource"], d.context.whyItMattersSource],
        [["context", "strategy", "source"], d.context.strategy?.source],
        [["closeDate", "source"], d.closeDate?.source],
        [["focus", "ticketSize", "source"], d.focus.ticketSize?.source],
        [["lps", "source"], d.lps?.source],
        [["previousFund", "source"], d.previousFund?.source],
        ...(d.people ?? []).map((p, i): [(string | number)[], number] => [["people", i, "source"], p.source]),
      ],
      d.sources.length,
    );

    checkReportedRule(issue, {
      reported: d.reported,
      headline: d.copy.headline,
      sources: d.sources,
      flag: "reported: true",
      officialWhat: "the firm, its LPs or a regulator filing",
      otherwise: 'set "reported": true',
    });
  });

/**
 * The copy must describe the figure the way the size type does (the caption
 * already does): a target never reads as money raised or closed.
 */
function checkSizeWording(issue: ReturnType<typeof issueFor>, d: Pick<FundData, "sizeType" | "copy">) {
  const t = d.sizeType;
  const sizeLabel = SIZE_TYPES[t].label.toLowerCase();
  const isClose = CLOSE_SIZE_TYPES.includes(t);
  const fields: [string, string | undefined][] = [
    ["headline", d.copy.headline],
    ["statement", d.copy.statement],
    ["highlight", d.copy.highlight],
  ];
  for (const [field, s] of fields) {
    if (!s) continue;
    const close = !isClose && s.match(SIZE_WORDING.closeVerbs);
    if (close) {
      issue(["copy", field], `sizeType is "${t}": "${close[0]}" is only for a first or final close. A ${sizeLabel} is not money raised.`);
    }
    const commit = t !== "commitment" && s.match(SIZE_WORDING.commitVerbs);
    if (commit) issue(["copy", field], `sizeType is "${t}": "${commit[0]}" is only for a commitment.`);
  }
  const req = SIZE_WORDING.required[t];
  if (/\{\{\s*size\s*\}\}/.test(d.copy.headline) && !req.re.test(d.copy.headline)) {
    issue(["copy", "headline"], `sizeType is "${t}": a headline that shows {{size}} must say ${req.says}.`);
  }
}

export type FundData = z.infer<typeof fundDataSchema>;
export type FundDataInput = z.input<typeof fundDataSchema>;
export type FundInput = FundData & { file: DataFileName };

/** File slug: firm + fund, or the fund name alone when it already starts with the firm name. */
export const fundSlug = (d: Pick<FundData, "firm" | "fund">) => {
  const firm = slugify(d.firm.name);
  const fund = slugify(d.fund.name);
  return fund.startsWith(firm) ? fund : `${firm}-${fund}`;
};

/** Validates raw JSON + its file name. Throws one readable error listing every problem. */
export const validateFundData = (input: unknown, fileName: string): FundInput =>
  validateStoryFile({
    input,
    fileName,
    schema: fundDataSchema,
    what: "fund data",
    slugWhat: "firm-and-fund-slug",
    slug: (d) => ({ slug: fundSlug(d), from: "firm + fund name" }),
    dates: (d) => [
      ["announcedDate", d.announcedDate],
      ["closeDate", d.closeDate?.date],
    ],
  });
