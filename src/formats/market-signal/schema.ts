/**
 * MARKET SIGNAL input: one data file per theme,
 * data/market-signal/<YYYY-MM-DD>-<theme-slug>.json (samples: sample-<theme-slug>.json).
 *
 * The theme is a REPRODUCIBLE filter on the funding log (sectors, regions,
 * stages, oneLiner keywords) over a date window: anyone can re-run it. Every
 * figure (rounds, total, change vs the previous period of the same length,
 * share of all covered rounds, example rounds) is computed from the log, never
 * typed. Optional: one external stat from an original source (structured,
 * like TECH PULSE key stats). The analysis is opinion.
 */

import { z } from "zod";
import { SIGNAL_WINDOW_DAYS } from "../../config/marketSignal";
import { PRIMARY_SOURCE_TYPES } from "../../config/techPulse";
import { accentCount, checkSourceRefs, isoDate, issueFor, text, validateStoryFile, type Issue } from "../../lib/dataFile";
import { daysBetween } from "../../lib/dates";
import { hasNoFreeNumbers } from "../../lib/placeholders";
import { roundFilterSchema } from "../../lib/roundFilter";
import { statProblems } from "../../lib/stats";
import { keyStatSchema, pulseSourceSchema } from "../tech-pulse/schema";

const max = (n: number, what = "it goes on a slide") => text.max(n, `Keep it under ${n} characters: ${what}.`);

/** Placeholders the copy and analysis may use; all are computed from the log. */
export const SIGNAL_PLACEHOLDERS = ["count", "total", "change", "share", "previous", "allRounds"] as const;

export const marketSignalDataSchema = z
  .strictObject({
    /** true only for sample files (sample-*.json): they read the sample log fixtures, never the real logs. */
    sample: z.boolean().optional(),
    /** Set with updateReason to post the same theme again within 30 days. */
    isUpdate: z.boolean().optional(),
    updateReason: text.optional(),
    theme: z.strictObject({
      /** Stable theme id for the 30-day duplicate rule, e.g. "ai-compliance". The file slug must match it. */
      slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "theme.slug is a lowercase kebab-case slug."),
      /** Completes "… matched <title>": lowercase unless it starts with a name ("AI for compliance"). */
      title: max(60, "it is the theme's name in the caption and the log"),
    }),
    /** The theme definition: sectors and/or oneLiner keywords (at least one), optionally regions and stages. */
    filter: roundFilterSchema,
    /** Rounds announced from–to (inclusive). The comparison period is the same number of days just before. */
    window: z.strictObject({ from: isoDate, to: isoDate }),
    /** Optional external figure (e.g. from an original research report), cited to a primary source. Shown as the 4th tile. */
    externalStat: keyStatSchema.optional(),
    /** Sources for the external stat (and any other external fact). The log rounds' own sources are added automatically. */
    sources: z.array(pulseSourceSchema).default([]),
    copy: z.strictObject({
      /** One [[accent]]; figures only as {{count}}, {{total}}, {{change}}, {{share}}, {{previous}}, {{allRounds}}. */
      headline: text,
      /** The signal in one line (DarkStatement headline). */
      statement: max(90),
      /** Slide-1 highlight. Default: the window, e.g. "1 Sep – 30 Nov 2026". */
      highlight: max(32).optional(),
      /** Optional headline above the key numbers (max 2 lines). */
      statsHeadline: max(60).optional(),
    }),
    /** Opinion → "Analysis" slide + "Our read:". No figures (they come from the log). */
    analysis: z.strictObject({ headline: max(80), body: max(150, "it is the 3-line Analysis body") }),
  })
  .superRefine((d, ctx) => {
    const issue: Issue = issueFor(ctx);
    if (!d.filter.sectors && !d.filter.keywords) {
      issue(["filter"], "A theme needs sectors and/or keywords: regions and stages alone don't define a theme.");
    }
    if (d.window.from > d.window.to) issue(["window", "to"], "window.to is before window.from.");
    else {
      const days = daysBetween(d.window.from, d.window.to) + 1;
      if (days < SIGNAL_WINDOW_DAYS.min || days > SIGNAL_WINDOW_DAYS.max) {
        issue(["window"], `The window is ${days} days; use ${SIGNAL_WINDOW_DAYS.min}–${SIGNAL_WINDOW_DAYS.max} (a month to six months).`);
      }
    }
    const n = accentCount(d.copy.headline);
    if (n !== 1) issue(["copy", "headline"], n < 0 ? "Unbalanced [[ ]] in headline." : `Headline needs exactly one [[accent]] phrase, found ${n}.`);
    for (const [path, s] of [
      [["copy", "statement"], d.copy.statement],
      [["copy", "statsHeadline"], d.copy.statsHeadline],
      [["analysis", "headline"], d.analysis.headline],
    ] as [string[], string | undefined][]) {
      if (s && accentCount(s) < 0) issue(path, "Unbalanced [[ ]].");
    }
    const texts: [(string | number)[], string | undefined][] = [
      [["copy", "headline"], d.copy.headline],
      [["copy", "statement"], d.copy.statement],
      [["copy", "highlight"], d.copy.highlight],
      [["copy", "statsHeadline"], d.copy.statsHeadline],
      [["analysis", "headline"], d.analysis.headline],
      [["analysis", "body"], d.analysis.body],
      [["externalStat", "label"], d.externalStat?.label],
    ];
    for (const [path, s] of texts) {
      if (!s) continue;
      if (!hasNoFreeNumbers(s)) {
        issue(path, `"${s}" contains a free-text number. Figures come from the log: write {{count}}, {{total}}, {{change}}, {{share}}, {{previous}} or {{allRounds}}.`);
      }
      for (const m of s.matchAll(/\{\{\s*([a-zA-Z0-9]+)\s*\}\}/g)) {
        if (!(SIGNAL_PLACEHOLDERS as readonly string[]).includes(m[1])) {
          issue(path, `{{${m[1]}}} isn't a market signal placeholder. Use ${SIGNAL_PLACEHOLDERS.map((p) => `{{${p}}}`).join(", ")}.`);
        }
      }
    }
    if (d.isUpdate && !d.updateReason) issue(["updateReason"], 'isUpdate: true needs an "updateReason".');
    if (d.updateReason && !d.isUpdate) issue(["isUpdate"], "updateReason is set but isUpdate is not true.");
    if (d.externalStat) {
      for (const p of statProblems(d.externalStat)) issue(["externalStat"], p);
      checkSourceRefs(issue, [[["externalStat", "source"], d.externalStat.source]], d.sources.length);
      const src = d.sources[d.externalStat.source];
      if (src && !(PRIMARY_SOURCE_TYPES as readonly string[]).includes(src.type)) {
        issue(
          ["externalStat", "source"],
          `The external stat cites "${src.name}" (${src.type}). It must cite the primary source: the official body, the company or the ORIGINAL research report, never coverage of it.`,
        );
      }
    }
  });

export type MarketSignalInput = z.input<typeof marketSignalDataSchema>;
export type MarketSignalData = z.infer<typeof marketSignalDataSchema> & { file: { date: string | null; sample: boolean; slug: string } };

/** Post date: the file-name date; samples use the day after the window. */
export const signalPostDate = (d: MarketSignalData, addDay: (iso: string, n: number) => string) => d.file.date ?? addDay(d.window.to, 1);

export const validateMarketSignalData = (input: unknown, fileName: string): MarketSignalData =>
  validateStoryFile({
    input,
    fileName,
    schema: marketSignalDataSchema,
    what: "market signal data",
    slugWhat: "theme-slug",
    slug: (d) => ({ slug: d.theme.slug, from: "theme.slug" }),
    dates: (d) => [
      ["window.to", d.window.to],
      ...d.sources.map((s, i): [string, string] => [`sources[${i}].date`, s.date]),
    ],
  }) as MarketSignalData;
