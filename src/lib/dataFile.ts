/**
 * Shared pieces of the single-story data files (data/funding/, data/deals/,
 * data/funds/): zod field helpers, the official/media source schema, file-name
 * rules, slugs, accent checks, the shared copy / source / reported rules and
 * file validation.
 */

import { z } from "zod";
import { parseAccent } from "../components/text/accent";
import { wordCount } from "./text";

export const text = z.string().trim().min(1);
export const isoDate = z.iso.date();
export const currency = z.string().regex(/^[A-Z]{3}$/, "Use a 3-letter ISO currency code, e.g. EUR");
export const names = z.array(text).refine((a) => new Set(a.map((n) => n.toLowerCase())).size === a.length, "Duplicate names");

/** Number of [[accent]] phrases; -1 when the markup doesn't parse. */
export const accentCount = (s: string) => {
  try {
    return parseAccent(s).filter((p) => p.accent).length;
  } catch {
    return -1;
  }
};

/** official = the parties' own announcement (company, investor, acquirer, exchange, regulator filing); media = press coverage. */
export const sourceSchema = z.strictObject({
  name: text,
  url: z.url({ protocol: /^https?$/ }),
  date: isoDate,
  type: z.enum(["official", "media"]),
});
export type TypedSource = z.infer<typeof sourceSchema>;

export type DataFileName = { date: string | null; sample: boolean; slug: string };

/** <YYYY-MM-DD>-<slug>.json, or sample-<slug>.json for samples. */
export const parseDataFileName = (fileName: string, slugWhat = "company-slug"): DataFileName => {
  const base = fileName.replace(/^.*[\\/]/, "");
  const m = base.match(/^(?:(\d{4}-\d{2}-\d{2})|(sample))-([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/);
  if (!m) {
    throw new Error(`Data file name "${base}" must be <YYYY-MM-DD>-<${slugWhat}>.json (or sample-<${slugWhat}>.json).`);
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

/** Name rules shared by all data files: sample flag matches the file name. */
export const sampleFlagProblem = (file: DataFileName, sample: boolean | undefined): string | null =>
  file.sample === Boolean(sample)
    ? null
    : file.sample
      ? '✖ sample-*.json files must set "sample": true.'
      : '✖ "sample": true is only allowed in sample-*.json files.';

// --- Single-story data files (funding alert, deal watch, vc movement) ---------------

export const hq = z.strictObject({ city: text, country: text });

/** Completes "<Company> …", e.g. "builds fraud detection for banks". Max 15 words, lowercase start, no final period. */
export const oneLiner = text
  .refine((s) => wordCount(s) <= 15, { error: (iss) => `oneLiner has ${wordCount(String(iss.input))} words; max 15.` })
  .refine((s) => /^\p{Ll}/u.test(s), 'oneLiner must start lowercase: it completes "<Company> …" (e.g. "builds…").')
  .refine((s) => !/[.!?]$/.test(s), "oneLiner is a phrase, not a sentence: no final punctuation.");

/** 0-based index into `sources`. */
export const sourceIndex = z.number().int().min(0);
/** A stated fact with the index of the source backing it. */
export const sourced = z.strictObject({ text, source: sourceIndex });

export type Issue = (path: (string | number)[], message: string) => void;
export const issueFor =
  (ctx: z.RefinementCtx): Issue =>
  (path, message) =>
    ctx.addIssue({ code: "custom", path, message });

/** Every [path, index] must point into `sources`. */
export const checkSourceRefs = (issue: Issue, refs: [(string | number)[], number | undefined][], sourceCount: number) => {
  for (const [path, i] of refs) {
    if (i !== undefined && i >= sourceCount) {
      issue(path, `${path.join(".")} is ${i}, but sources has ${sourceCount} entr${sourceCount === 1 ? "y" : "ies"}: Source index ${i} is out of range (0-based).`);
    }
  }
};

/**
 * Headline with exactly one accent; statement ↔ highlight (unless
 * `highlightOptional`); analysis markup; isUpdate ↔ updateReason.
 */
export const checkStoryCopy = (
  issue: Issue,
  d: {
    copy: { headline: string; statement?: string; highlight?: string };
    context: { analysis?: { headline: string } };
    isUpdate?: boolean;
    updateReason?: string;
  },
  opts: { highlightOptional?: boolean } = {},
) => {
  const n = accentCount(d.copy.headline);
  if (n !== 1) issue(["copy", "headline"], n < 0 ? "Unbalanced [[ ]] in headline." : `Headline needs exactly one [[accent]] phrase, found ${n}.`);
  if (d.copy.statement && accentCount(d.copy.statement) < 0) issue(["copy", "statement"], "Unbalanced [[ ]] in statement.");
  if (d.context.analysis && accentCount(d.context.analysis.headline) < 0) {
    issue(["context", "analysis", "headline"], "Unbalanced [[ ]] in analysis headline.");
  }
  if (d.copy.statement && !d.copy.highlight && !opts.highlightOptional) issue(["copy", "highlight"], "copy.statement needs copy.highlight (the phrase on the highlight block).");
  if (d.copy.highlight && !d.copy.statement) issue(["copy", "highlight"], "copy.highlight is only used with copy.statement. Add a statement or remove it.");
  if (d.isUpdate && !d.updateReason) issue(["updateReason"], 'isUpdate: true needs an "updateReason".');
  if (d.updateReason && !d.isUpdate) issue(["isUpdate"], "updateReason is set but isUpdate is not true.");
};

/** Reported items say "reportedly" in the headline; confirmed ones need an official source. */
export const checkReportedRule = (
  issue: Issue,
  o: { reported: boolean; headline: string; sources: readonly TypedSource[]; flag: string; officialWhat: string; otherwise: string },
) => {
  if (o.reported && !/\breportedly\b/i.test(o.headline)) issue(["copy", "headline"], `${o.flag}: the headline must say "reportedly".`);
  if (!o.reported && !o.sources.some((s) => s.type === "official")) {
    issue(["sources"], `Needs at least one "official" source (${o.officialWhat}), or ${o.otherwise}.`);
  }
};

/**
 * Validates raw JSON + its file name for a single-story format. Throws one
 * readable error listing every problem: schema, file name, slug, sample flag,
 * and dates after the post date.
 */
export const validateStoryFile = <S extends z.ZodType>(o: {
  input: unknown;
  fileName: string;
  schema: S;
  /** "funding data", "deal data" … (error header). */
  what: string;
  /** Placeholder in the file-name rule, e.g. "company-slug". */
  slugWhat: string;
  /** Expected slug and what it is made from (for the message). */
  slug: (d: z.infer<S>) => { slug: string; from: string };
  /** Dates that must not be after the post date: [field, date]. */
  dates: (d: z.infer<S>) => [string, string | undefined][];
}): z.infer<S> & { file: DataFileName } => {
  const problems: string[] = [];
  let file: DataFileName | null = null;
  try {
    file = parseDataFileName(o.fileName, o.slugWhat);
  } catch (e) {
    problems.push(`✖ ${(e as Error).message}`);
  }
  const result = o.schema.safeParse(o.input);
  if (!result.success) problems.push(z.prettifyError(result.error));
  if (result.success && file) {
    const d = result.data as z.infer<S> & { sample?: boolean };
    const expected = o.slug(d);
    if (expected.slug !== file.slug) problems.push(`✖ File slug "${file.slug}" doesn't match the ${expected.from} (expected "${expected.slug}").`);
    const sampleProblem = sampleFlagProblem(file, d.sample);
    if (sampleProblem) problems.push(sampleProblem);
    for (const [field, date] of o.dates(d)) {
      if (file.date && date && date > file.date) problems.push(`✖ ${field} ${date} is after the post date ${file.date} in the file name.`);
    }
  }
  if (problems.length) throw new Error(`Invalid ${o.what} (${o.fileName.replace(/^.*[\\/]/, "")}):\n${problems.join("\n")}`);
  return { ...(result.data as object), file: file! } as z.infer<S> & { file: DataFileName };
};
