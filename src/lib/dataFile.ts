/**
 * Shared pieces of the single-story data files (data/funding/, data/deals/):
 * zod field helpers, the official/media source schema, file-name rules,
 * slugs and accent checks.
 */

import { z } from "zod";
import { parseAccent } from "../components/text/accent";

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
