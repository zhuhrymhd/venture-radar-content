/**
 * FUNDING ALERT input: one data file per funding round,
 * data/funding/<YYYY-MM-DD>-<company-slug>.json (samples: sample-<company-slug>.json).
 * The format builds the carousel and caption from this; agents never assemble slides.
 */

import { z } from "zod";
import { REGION_IDS, STAGE_IDS } from "../../config/funding";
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
  oneLiner,
  parseDataFileName as parseFileName,
  slugify,
  sourceSchema,
  text,
  validateStoryFile,
} from "../../lib/dataFile";
import { sentenceCount } from "../../lib/text";

export { slugify } from "../../lib/dataFile";
export { sentenceCount, wordCount } from "../../lib/text";

/** official = company or investor announcement; media = press coverage. */
export const fundingSourceSchema = sourceSchema;

export const fundingDataSchema = z
  .strictObject({
    /** true only for sample files (sample-*.json). Samples never enter the real funding log. */
    sample: z.boolean().optional(),
    /** Set with updateReason to post a follow-up on a round already logged within 90 days. */
    isUpdate: z.boolean().optional(),
    updateReason: text.optional(),
    company: z.strictObject({
      name: text,
      website: z.url({ protocol: /^https?$/ }),
      hq,
      /** Completes "<Company> …", e.g. "automates customs paperwork for freight forwarders". Max 15 words. */
      oneLiner,
    }),
    round: z.strictObject({
      amount: z.number().positive(),
      currency,
      stage: z.enum(STAGE_IDS),
      /** "reported": not (yet) officially announced; needs "reportedly" in the headline. */
      status: z.enum(["confirmed", "reported"]).default("confirmed"),
      announcedDate: isoDate,
      leadInvestors: names,
      /** Only confirmed names. */
      otherInvestors: names,
    }),
    tags: z.strictObject({
      sector: z.array(z.enum(SECTOR_IDS)).min(1).max(3),
      region: z.enum(REGION_IDS),
    }),
    context: z.strictObject({
      /** Full sentence(s), used verbatim on the facts slide and in the caption. */
      useOfFunds: text.optional(),
      /** 1–2 factual sentences. */
      whyItMatters: text.refine(
        (s) => sentenceCount(s) >= 1 && sentenceCount(s) <= 2,
        "whyItMatters must be 1–2 sentences.",
      ),
      /** Index (0-based) into `sources` of the source that backs whyItMatters. Required. */
      whyItMattersSource: z.number().int().min(0).optional(),
      /** Opinion. Becomes an "Analysis" slide and an "Our read:" paragraph. */
      analysis: z.strictObject({ headline: text, body: text }).optional(),
    }),
    copy: z.strictObject({
      /** Slide 1 headline with one [[accent]]. Use {{amount}} / {{company}} instead of typing them. */
      headline: text,
      /** Optional DarkStatement slide headline (needs `highlight`). */
      statement: text.optional(),
      /** Short phrase on the highlight block of the statement slide. */
      highlight: text.max(40).optional(),
    }),
    sources: z.array(fundingSourceSchema).min(1, "At least one source is required."),
  })
  .superRefine((d, ctx) => {
    const issue = issueFor(ctx);
    checkStoryCopy(issue, d);

    const wim = d.context.whyItMattersSource;
    if (wim === undefined) {
      issue(
        ["context", "whyItMattersSource"],
        "whyItMatters must be backed by a source: set context.whyItMattersSource to the index of that source in `sources` " +
          "(add the source if it's missing), or move the sentence into context.analysis (opinion).",
      );
    }
    checkSourceRefs(issue, [[["context", "whyItMattersSource"], wim]], d.sources.length);

    checkReportedRule(issue, {
      reported: d.round.status === "reported",
      headline: d.copy.headline,
      sources: d.sources,
      flag: 'round.status is "reported"',
      officialWhat: "company or investor announcement",
      otherwise: 'set round.status to "reported"',
    });
    if (d.sources.some((s) => s.date < d.round.announcedDate && s.type === "official")) {
      issue(["sources"], "An official source is dated before round.announcedDate. Check the dates.");
    }
  });

export type FundingData = z.infer<typeof fundingDataSchema>;
export type FundingDataInput = z.input<typeof fundingDataSchema>;

/** File name rules: <YYYY-MM-DD>-<company-slug>.json, or sample-<company-slug>.json for samples. */
export const parseDataFileName = (fileName: string) => parseFileName(fileName, "company-slug");

/** Validates raw JSON + its file name. Throws one readable error listing every problem. */
export const validateFundingData = (input: unknown, fileName: string): FundingData & { file: ReturnType<typeof parseDataFileName> } =>
  validateStoryFile({
    input,
    fileName,
    schema: fundingDataSchema,
    what: "funding data",
    slugWhat: "company-slug",
    slug: (d) => ({ slug: slugify(d.company.name), from: "company name" }),
    dates: (d) => [["round.announcedDate", d.round.announcedDate]],
  });
