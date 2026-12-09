/**
 * FUNDING ALERT input: one data file per funding round,
 * data/funding/<YYYY-MM-DD>-<company-slug>.json (samples: sample-<company-slug>.json).
 * The format builds the carousel and caption from this; agents never assemble slides.
 */

import { z } from "zod";
import { REGION_IDS, STAGE_IDS } from "../../config/funding";
import { SECTOR_IDS } from "../../config/sectors";
import { parseAccent } from "../../components/text/accent";

const text = z.string().trim().min(1);
const isoDate = z.iso.date();
const currency = z.string().regex(/^[A-Z]{3}$/, "Use a 3-letter ISO currency code, e.g. EUR");
const names = z.array(text).refine((a) => new Set(a.map((n) => n.toLowerCase())).size === a.length, "Duplicate names");

export const wordCount = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
export const sentenceCount = (s: string) => s.split(/(?<=[.!?])\s+(?=\S)/).filter((x) => x.trim()).length;

/** Accent markup must parse; exactly one [[accent]] in a headline. */
const accentCount = (s: string) => {
  try {
    return parseAccent(s).filter((p) => p.accent).length;
  } catch {
    return -1;
  }
};

export const fundingSourceSchema = z.strictObject({
  name: text,
  url: z.url({ protocol: /^https?$/ }),
  date: isoDate,
  /** official = company or investor announcement; media = press coverage. */
  type: z.enum(["official", "media"]),
});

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
      hq: z.strictObject({ city: text, country: text }),
      /** Completes "<Company> …", e.g. "automates customs paperwork for freight forwarders". Max 15 words. */
      oneLiner: text
        .refine((s) => wordCount(s) <= 15, { error: (iss) => `oneLiner has ${wordCount(String(iss.input))} words; max 15.` })
        .refine((s) => /^\p{Ll}/u.test(s), 'oneLiner must start lowercase: it completes "<Company> …" (e.g. "builds…").')
        .refine((s) => !/[.!?]$/.test(s), "oneLiner is a phrase, not a sentence: no final punctuation."),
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
    const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: "custom", path, message });

    const n = accentCount(d.copy.headline);
    if (n !== 1) issue(["copy", "headline"], n < 0 ? "Unbalanced [[ ]] in headline." : `Headline needs exactly one [[accent]] phrase, found ${n}.`);
    if (d.copy.statement && accentCount(d.copy.statement) < 0) issue(["copy", "statement"], "Unbalanced [[ ]] in statement.");
    if (d.context.analysis && accentCount(d.context.analysis.headline) < 0) {
      issue(["context", "analysis", "headline"], "Unbalanced [[ ]] in analysis headline.");
    }

    if (d.copy.statement && !d.copy.highlight) issue(["copy", "highlight"], "copy.statement needs copy.highlight (the phrase on the highlight block).");
    if (d.copy.highlight && !d.copy.statement) issue(["copy", "highlight"], "copy.highlight is only used with copy.statement. Add a statement or remove it.");

    if (d.isUpdate && !d.updateReason) issue(["updateReason"], 'isUpdate: true needs an "updateReason".');
    if (d.updateReason && !d.isUpdate) issue(["isUpdate"], 'updateReason is set but isUpdate is not true.');

    const wim = d.context.whyItMattersSource;
    if (wim === undefined) {
      issue(
        ["context", "whyItMattersSource"],
        "whyItMatters must be backed by a source: set context.whyItMattersSource to the index of that source in `sources` " +
          "(add the source if it's missing), or move the sentence into context.analysis (opinion).",
      );
    } else if (wim >= d.sources.length) {
      issue(["context", "whyItMattersSource"], `whyItMattersSource is ${wim}, but sources has ${d.sources.length} entr${d.sources.length === 1 ? "y" : "ies"} (0-based index).`);
    }

    const reported = d.round.status === "reported";
    if (reported && !/\breportedly\b/i.test(d.copy.headline)) {
      issue(["copy", "headline"], 'round.status is "reported": the headline must say "reportedly".');
    }
    if (!reported && !d.sources.some((s) => s.type === "official")) {
      issue(["sources"], 'Needs at least one "official" source (company or investor announcement), or set round.status to "reported".');
    }
    if (d.sources.some((s) => s.date < d.round.announcedDate && s.type === "official")) {
      issue(["sources"], "An official source is dated before round.announcedDate. Check the dates.");
    }
  });

export type FundingData = z.infer<typeof fundingDataSchema>;
export type FundingDataInput = z.input<typeof fundingDataSchema>;

/** File name rules: <YYYY-MM-DD>-<company-slug>.json, or sample-<company-slug>.json for samples. */
export const parseDataFileName = (fileName: string) => {
  const base = fileName.replace(/^.*[\\/]/, "");
  const m = base.match(/^(?:(\d{4}-\d{2}-\d{2})|(sample))-([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/);
  if (!m) {
    throw new Error(`Data file name "${base}" must be <YYYY-MM-DD>-<company-slug>.json (or sample-<company-slug>.json).`);
  }
  return { date: m[1] ?? null, sample: Boolean(m[2]), slug: m[3] };
};

export const slugify = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Validates raw JSON + its file name. Throws one readable error listing every problem. */
export const validateFundingData = (input: unknown, fileName: string): FundingData & { file: ReturnType<typeof parseDataFileName> } => {
  const problems: string[] = [];
  let file: ReturnType<typeof parseDataFileName> | null = null;
  try {
    file = parseDataFileName(fileName);
  } catch (e) {
    problems.push(`✖ ${(e as Error).message}`);
  }
  const result = fundingDataSchema.safeParse(input);
  if (!result.success) problems.push(z.prettifyError(result.error));
  if (result.success && file) {
    const d = result.data;
    if (slugify(d.company.name) !== file.slug) {
      problems.push(`✖ File slug "${file.slug}" doesn't match the company name (expected "${slugify(d.company.name)}").`);
    }
    if (file.sample !== Boolean(d.sample)) {
      problems.push(file.sample ? '✖ sample-*.json files must set "sample": true.' : '✖ "sample": true is only allowed in sample-*.json files.');
    }
    if (file.date && d.round.announcedDate > file.date) {
      problems.push(`✖ round.announcedDate ${d.round.announcedDate} is after the post date ${file.date} in the file name.`);
    }
  }
  if (problems.length) throw new Error(`Invalid funding data (${fileName.replace(/^.*[\\/]/, "")}):\n${problems.join("\n")}`);
  return { ...result.data!, file: file! };
};
