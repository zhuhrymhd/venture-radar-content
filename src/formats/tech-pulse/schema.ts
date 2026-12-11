/**
 * TECH PULSE input: one data file per development,
 * data/tech-pulse/<YYYY-MM-DD>-<topic-slug>.json (samples: sample-<topic-slug>.json).
 * The format builds the carousel and caption from this; agents never assemble
 * slides.
 *
 * "What is changing in technology?": a development that shapes the technology
 * investment landscape (regulation, policy, a standard, a platform shift, a big
 * cost or capability change, a market-structure change), with its commercial and
 * investment implications. Not plain product announcements.
 *
 * Numbers live only in keyStats (structured, formatted in code, each citing a
 * primary source); every text field rejects free-text numbers and uses
 * {{stat1}} … {{stat4}} instead.
 */

import { z } from "zod";
import { GLOBAL_REGION, REGION_OR_GLOBAL_IDS } from "../../config/funding";
import { SECTOR_IDS } from "../../config/sectors";
import {
  DEVELOPMENT_TYPE_IDS,
  PRIMARY_SOURCE_TYPES,
  PULSE_SOURCE_TYPES,
  REGULATORY_TYPES,
  STATUS_IDS,
  STATUS_WORDING,
  STATUSES,
} from "../../config/techPulse";
import { accentCount, checkSourceRefs, currency, isoDate, issueFor, sourceIndex, text, validateStoryFile, type Issue } from "../../lib/dataFile";
import { hasNoFreeNumbers } from "../../lib/placeholders";
import { DURATION_UNITS, STAT_KINDS, statProblems } from "../../lib/stats";
import { sentenceCount } from "../../lib/text";

const unique = <T>(a: T[]) => new Set(a).size === a.length;
/** Both implication lines share the Analysis body (3 lines). */
const IMPLICATIONS_MAX_CHARS = 105;
const max = (n: number, what = "it goes on a slide") => text.max(n, `Keep it under ${n} characters: ${what}.`);

export const pulseSourceSchema = z.strictObject({
  name: text,
  url: z.url({ protocol: /^https?$/ }),
  date: isoDate,
  type: z.enum(PULSE_SOURCE_TYPES),
});
export type PulseSource = z.infer<typeof pulseSourceSchema>;

/** "2025", "2026-03" or "2026-03-31": the period or date the stat describes. */
const asOf = z.string().regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, 'asOf is "YYYY", "YYYY-MM" or "YYYY-MM-DD".');

export const keyStatSchema = z.strictObject({
  value: z.number(),
  kind: z.enum(STAT_KINDS),
  /** money only. */
  currency: currency.optional(),
  /** duration only. */
  unit: z.enum(DURATION_UNITS).optional(),
  /** Reads after the number on the tile and in the caption: "of EU firms used AI". No numbers (years are fine). */
  label: max(60),
  /** Index of the PRIMARY source (official body, company or the original report; never coverage of it). */
  source: sourceIndex,
  asOf,
});
export type KeyStat = z.infer<typeof keyStatSchema>;

export const techPulseDataSchema = z
  .strictObject({
    /** true only for sample files (sample-*.json). Samples never enter the real tech pulse log. */
    sample: z.boolean().optional(),
    /** Set with updateReason to post the same topic again within 30 days (e.g. a proposal is adopted). */
    isUpdate: z.boolean().optional(),
    updateReason: text.optional(),
    topic: z.strictObject({
      /** Stable topic id for the 30-day duplicate rule, e.g. "eu-ai-act-delay". The file slug must match it. */
      slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "topic.slug is a lowercase kebab-case slug."),
      title: max(80, "it is the topic's name in the log"),
      /** 1–3 canonical sectors, most defining first. */
      sectors: z.array(z.enum(SECTOR_IDS)).min(1).max(3).refine(unique, "Duplicate sectors."),
      /** 1–3 regions, or "global" alone. */
      regions: z.array(z.enum(REGION_OR_GLOBAL_IDS)).min(1).max(3).refine(unique, "Duplicate regions."),
    }),
    development: z.strictObject({
      type: z.enum(DEVELOPMENT_TYPE_IDS),
      /** Who made the change: "European Commission", "Nvidia". */
      actor: max(60, "it is a name"),
      /** When it changed (proposal tabled, rule adopted, price cut announced …). Not the article date. */
      date: isoDate,
      /** What changed, 1–2 factual sentences (the statement slide body). */
      text: max(160),
      source: sourceIndex,
      /** regulation / policy / standard only. */
      status: z.enum(STATUS_IDS).optional(),
      /** When the rule applies (adopted: future, optional; in force: required). Only if a source states it. */
      effectiveDate: z.strictObject({ date: isoDate, source: sourceIndex }).optional(),
    }),
    /** 2–4 key numbers; never typed as text anywhere else. */
    keyStats: z.array(keyStatSchema).min(2, "keyStats needs 2–4 stats.").max(4, "keyStats needs 2–4 stats."),
    /** Facts: which companies / segments are affected and how. */
    whoIsAffected: z.strictObject({ headline: max(75), body: max(160), source: sourceIndex }),
    /** Analysis (opinion): the "Analysis" slide and "Our read:" in the caption. */
    implications: z.strictObject({ headline: max(80), forInvestors: max(75), forFounders: max(75) }),
    copy: z.strictObject({
      /** One [[accent]]; figures only as {{stat1}} … {{stat4}}. */
      headline: text,
      /** What changed, in one line (the statement slide headline). */
      statement: max(90),
      /** Slide 1 highlight, e.g. "New EU rule" or the sector. Default: development type (· status). */
      highlight: max(32, "it is one line on slide 1").optional(),
      /** Optional headline above the key numbers (max 2 lines). */
      statsHeadline: max(60).optional(),
    }),
    sources: z.array(pulseSourceSchema).min(2, "A tech pulse needs at least 2 sources (at least one primary)."),
  })
  .superRefine((d, ctx) => {
    const issue = issueFor(ctx);
    const dev = d.development;

    // Copy markup and update flags.
    const n = accentCount(d.copy.headline);
    if (n !== 1) issue(["copy", "headline"], n < 0 ? "Unbalanced [[ ]] in headline." : `Headline needs exactly one [[accent]] phrase, found ${n}.`);
    for (const [path, s] of [
      [["copy", "statement"], d.copy.statement],
      [["copy", "statsHeadline"], d.copy.statsHeadline],
      [["implications", "headline"], d.implications.headline],
      [["whoIsAffected", "headline"], d.whoIsAffected.headline],
    ] as [string[], string | undefined][]) {
      if (s && accentCount(s) < 0) issue(path, `Unbalanced [[ ]] in ${path.join(".")}.`);
    }
    if (d.isUpdate && !d.updateReason) issue(["updateReason"], 'isUpdate: true needs an "updateReason".');
    if (d.updateReason && !d.isUpdate) issue(["isUpdate"], "updateReason is set but isUpdate is not true.");
    if (sentenceCount(dev.text) > 2) issue(["development", "text"], "development.text is 1–2 sentences.");
    const implLen = d.implications.forInvestors.length + d.implications.forFounders.length;
    if (implLen > IMPLICATIONS_MAX_CHARS) {
      issue(["implications"], `forInvestors + forFounders have ${implLen} characters; keep them under ${IMPLICATIONS_MAX_CHARS} together: both go in the 3-line Analysis body ("For investors, … For founders, …").`);
    }
    for (const k of ["forInvestors", "forFounders"] as const) {
      if (!/^(\p{Ll}|\p{Lu}{2,}|\{\{)/u.test(d.implications[k])) {
        issue(["implications", k], `implications.${k} completes "For ${k === "forInvestors" ? "investors" : "founders"}, …": start lowercase (or with an acronym).`);
      }
    }

    // No free-text numbers anywhere we write: figures come from keyStats via {{statN}}.
    const hint = "Numbers come only from keyStats: add the figure there and write {{stat1}} … {{stat4}}.";
    const free: [(string | number)[], string | undefined][] = [
      [["copy", "headline"], d.copy.headline],
      [["copy", "statement"], d.copy.statement],
      [["copy", "highlight"], d.copy.highlight],
      [["copy", "statsHeadline"], d.copy.statsHeadline],
      [["development", "text"], dev.text],
      [["whoIsAffected", "headline"], d.whoIsAffected.headline],
      [["whoIsAffected", "body"], d.whoIsAffected.body],
      [["implications", "headline"], d.implications.headline],
      [["implications", "forInvestors"], d.implications.forInvestors],
      [["implications", "forFounders"], d.implications.forFounders],
      ...d.keyStats.map((s, i): [(string | number)[], string] => [["keyStats", i, "label"], s.label]),
    ];
    for (const [path, s] of free) if (s && !hasNoFreeNumbers(s)) issue(path, `"${s}" contains a free-text number. ${hint}`);
    for (const [path, s] of free.slice(0, 4)) {
      const m = s?.match(/\{\{\s*stat(\d+)\s*\}\}/g) ?? [];
      for (const p of m) {
        const k = Number(p.replace(/\D/g, ""));
        if (k < 1 || k > d.keyStats.length) issue(path, `${p} doesn't exist: there are ${d.keyStats.length} keyStats ({{stat1}} … {{stat${d.keyStats.length}}}).`);
      }
    }

    // Stats: valid kind / unit / currency, primary sources only.
    d.keyStats.forEach((s, i) => {
      for (const m of statProblems(s)) issue(["keyStats", i, "value"], m);
      const src = d.sources[s.source];
      if (src && !PRIMARY_SOURCE_TYPES.includes(src.type)) {
        issue(["keyStats", i, "source"], `keyStats[${i}] cites "${src.name}" (${src.type}). Stats must cite the primary source: the official body, the company or the ORIGINAL research report, never coverage of it.`);
      }
    });

    // Sources: indexes in range; at least one primary.
    checkSourceRefs(
      issue,
      [
        [["development", "source"], dev.source],
        [["development", "effectiveDate", "source"], dev.effectiveDate?.source],
        [["whoIsAffected", "source"], d.whoIsAffected.source],
        ...d.keyStats.map((s, i): [(string | number)[], number] => [["keyStats", i, "source"], s.source]),
      ],
      d.sources.length,
    );
    if (!d.sources.some((s) => PRIMARY_SOURCE_TYPES.includes(s.type))) {
      issue(["sources"], 'Needs at least one primary source: "official" (regulator, government, standards body), "company" or "report" (the original research report).');
    }

    // Regions: global stands alone.
    if (d.topic.regions.includes(GLOBAL_REGION) && d.topic.regions.length > 1) issue(["topic", "regions"], '"global" stands alone: don\'t combine it with other regions.');

    // Regulation status and its wording.
    checkStatus(issue, d);
  });

export type TechPulseData = z.infer<typeof techPulseDataSchema>;
export type TechPulseInput = ReturnType<typeof validateTechPulseData>;

const checkStatus = (issue: Issue, d: z.infer<typeof techPulseDataSchema>) => {
  const dev = d.development;
  const regulatory = REGULATORY_TYPES.includes(dev.type);
  if (regulatory && !dev.status) {
    issue(["development", "status"], `A ${dev.type} needs a status: "proposed", "adopted" or "in-force". Check it in the official source: proposed ≠ adopted ≠ in force.`);
  }
  if (!regulatory && dev.status) issue(["development", "status"], `status is only for regulation, policy and standards, not "${dev.type}".`);
  if (!regulatory && dev.effectiveDate) issue(["development", "effectiveDate"], `effectiveDate is only for regulation, policy and standards, not "${dev.type}".`);
  if (!dev.status) return;
  if (dev.status === "proposed" && dev.effectiveDate) {
    issue(["development", "effectiveDate"], "A proposal has no effective date yet. Leave effectiveDate out (a planned date can go in development.text).");
  }
  if (dev.status === "in-force" && !dev.effectiveDate) issue(["development", "effectiveDate"], 'status "in-force" needs effectiveDate { date, source }: since when does it apply?');

  const fields: [(string | number)[], string | undefined][] = [
    [["copy", "headline"], d.copy.headline],
    [["copy", "statement"], d.copy.statement],
    [["copy", "highlight"], d.copy.highlight],
    [["copy", "statsHeadline"], d.copy.statsHeadline],
    [["development", "text"], dev.text],
  ];
  const label = STATUSES[dev.status].label.toLowerCase();
  for (const [path, s] of fields) {
    if (!s) continue;
    if (dev.status === "proposed" && STATUS_WORDING.adoptedWords.test(s)) {
      issue(path, `"${s}" reads as adopted, but the status is "proposed". A proposal is not law: say "proposes", "proposed" or "draft".`);
    }
    if (dev.status !== "in-force" && STATUS_WORDING.inForceWords.test(s)) {
      issue(path, `"${s}" reads as in force, but the status is "${label}". Say when it will apply instead ("applies from …").`);
    }
  }
  if (dev.status === "proposed" && !STATUS_WORDING.proposalWords.test(`${d.copy.headline} ${d.copy.statement}`)) {
    issue(["copy", "headline"], 'Status "proposed": the headline or statement must say so ("proposed", "proposal", "draft", "plans" or "consultation").');
  }
};

/** Samples have no post date in their file name; they use the development date. */
export const pulsePostDate = (d: { file: { date: string | null }; development: { date: string } }) => d.file.date ?? d.development.date;

/** Validates raw JSON + its file name. Throws one readable error listing every problem. */
export const validateTechPulseData = (input: unknown, fileName: string) => {
  const d = validateStoryFile({
    input,
    fileName,
    schema: techPulseDataSchema,
    what: "tech pulse data",
    slugWhat: "topic-slug",
    slug: (d) => ({ slug: d.topic.slug, from: `topic.slug "${d.topic.slug}"` }),
    dates: (d) => [
      ["development.date", d.development.date],
      ...(d.development.status === "in-force" ? ([["development.effectiveDate.date", d.development.effectiveDate?.date]] as [string, string | undefined][]) : []),
      ...d.keyStats.map((s, i): [string, string] => [`keyStats[${i}].asOf`, s.asOf]),
    ],
  });
  const postDate = pulsePostDate(d);
  const eff = d.development.effectiveDate;
  if (d.development.status === "adopted" && eff && eff.date <= postDate) {
    throw new Error(
      `Invalid tech pulse data (${fileName.replace(/^.*[\\/]/, "")}):\n✖ development.effectiveDate ${eff.date} is on or before the post date ${postDate}: the rule already applies, so the status is "in-force", not "adopted".`,
    );
  }
  return d;
};
