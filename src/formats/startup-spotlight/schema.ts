/**
 * STARTUP SPOTLIGHT input: one data file per company profile,
 * data/spotlights/<YYYY-MM-DD>-<company-slug>.json (samples: sample-<slug>.json).
 * The format builds the carousel and caption from this; agents never assemble
 * slides.
 *
 * A spotlight answers: what problem the company solves, how (technology /
 * business model), who founded it, where it is based, whether it has raised
 * capital, which markets it serves, and why investors should pay attention. It
 * is editorial, never advertising: company claims are attributed, superlatives
 * are rejected, relationships are disclosed and paid placements are not allowed.
 */

import { z } from "zod";
import { REGION_OR_GLOBAL_IDS, GLOBAL_REGION, STAGE_IDS } from "../../config/funding";
import { SECTOR_IDS } from "../../config/sectors";
import {
  ATTRIBUTION,
  HOOK_MAX_AGE_DAYS,
  HOOK_TYPE_IDS,
  OWN_BRANDS,
  PAID_PLACEMENT,
  SPOTLIGHT_SOURCE_TYPES,
} from "../../config/spotlight";
import {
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
  text,
  validateStoryFile,
  type DataFileName,
} from "../../lib/dataFile";
import { daysBetween } from "../../lib/dates";
import { sentenceCount, wordCount } from "../../lib/text";

const money = z.strictObject({ amount: z.number().positive(), currency });
const unique = <T>(a: T[]) => new Set(a).size === a.length;

/** company / official / media: see SPOTLIGHT_SOURCE_TYPES. */
export const spotlightSourceSchema = z.strictObject({
  name: text,
  url: z.url({ protocol: /^https?$/ }),
  date: isoDate,
  type: z.enum(SPOTLIGHT_SOURCE_TYPES),
});
export type SpotlightSource = z.infer<typeof spotlightSourceSchema>;

/** A short lowercase phrase that fits in brackets after a founder's name: "a former radiologist at Erasmus MC". */
const backgroundPhrase = text
  .refine((s) => wordCount(s) <= 12, "background is a short phrase: max 12 words.")
  .refine((s) => !/[.!?]$/.test(s), "background is a phrase, not a sentence: no final punctuation.");

/** One-line fact: a sourced sentence of at most `maxChars` characters (it goes on a slide). */
const slideFact = (maxChars: number) =>
  z.strictObject({
    text: text.max(maxChars, `Keep it under ${maxChars} characters: it goes on a slide.`),
    source: sourceIndex,
  });

/** Post id of a funding alert in the funding log. */
const fundingAlertId = z.string().regex(/^(\d{4}-\d{2}-\d{2}|sample)-funding-alert-[a-z0-9]+(-[a-z0-9]+)*$/, "Use the funding alert's post id, e.g. 2026-12-09-funding-alert-donna.");

export const spotlightDataSchema = z
  .strictObject({
    /** true only for sample files (sample-*.json). Samples never enter the real spotlight log. */
    sample: z.boolean().optional(),
    /** Set with updateReason to spotlight a company again within 12 months. */
    isUpdate: z.boolean().optional(),
    updateReason: text.optional(),
    company: z.strictObject({
      name: text,
      website: z.url({ protocol: /^https?$/ }),
      hq,
      foundedYear: z.number().int().min(1900).max(2100),
      /** Names and roles exactly as a source states them. */
      founders: z
        .array(z.strictObject({ name: text, role: text.max(30), background: z.strictObject({ text: backgroundPhrase, source: sourceIndex }).optional() }))
        .min(1)
        .max(4)
        .refine((a) => unique(a.map((f) => f.name.toLowerCase())), "Duplicate founder"),
      /** Index of the source for foundedYear, hq and the founders' names and roles. */
      profileSource: sourceIndex,
      employees: z.strictObject({ count: z.number().int().positive(), source: sourceIndex }).optional(),
    }),
    /** Why now: a recent, sourced event. Required: no hook, no spotlight. */
    hook: z.strictObject({
      type: z.enum(HOOK_TYPE_IDS),
      /** When it happened; within 30 days before the post date. */
      date: isoDate,
      /** One factual sentence; not for "funding" hooks (that sentence is built from funding.lastRound). No typed figures. */
      text: text.optional(),
      /** Slide 1 highlight: the hook in a few words ("Series A, December 2026", "First Gulf customer"). */
      highlight: text.max(32),
      source: sourceIndex,
    }),
    /** What problem it solves (DarkStatement body). Attributed if only the company says it. */
    problem: slideFact(160),
    /** How it works, as a full sentence (How it works headline + caption). Attributed if only the company says it. */
    solution: slideFact(75),
    /** How it makes money (How it works body). Attributed if only the company says it. */
    businessModel: slideFact(140),
    /** Only sourced facts. */
    traction: z
      .strictObject({
        /** Named customers, as a source names them. */
        customers: z.strictObject({ names: names.min(1).max(6), source: sourceIndex }).optional(),
        /** Metrics and partnerships, one sourced sentence each. */
        facts: z.array(sourced).max(3).default([]),
      })
      .optional(),
    funding: z
      .strictObject({
        /** Total raised to date, if a source states it (BigNumber). */
        totalRaised: z.strictObject({ amount: z.number().positive(), currency, source: sourceIndex }).optional(),
        lastRound: z
          .strictObject({
            stage: z.enum(STAGE_IDS),
            amount: z.union([z.literal("undisclosed"), money]),
            /** Announcement date. */
            date: isoDate,
            leadInvestors: names.default([]),
            source: sourceIndex,
            /** Post id of our FUNDING ALERT on this round, if we covered it (checked against the funding log). */
            fundingAlert: fundingAlertId.optional(),
          })
          .optional(),
      })
      .optional(),
    markets: z.strictObject({
      /** Regions it serves; "global" only alone. */
      regions: z.array(z.enum(REGION_OR_GLOBAL_IDS)).min(1).max(3).refine(unique, "Duplicate region"),
      /** Countries it serves, if a source names them (shown instead of the regions). */
      countries: names.min(1).max(5).optional(),
      /** Canonical sectors (src/config/sectors.ts), most defining first. */
      sectors: z.array(z.enum(SECTOR_IDS)).min(1).max(3).refine(unique, "Duplicate sector"),
      source: sourceIndex,
    }),
    context: z.strictObject({
      /** Opinion: why investors should pay attention. "Analysis" slide + "Our read:". */
      whyWatch: z.strictObject({ headline: text, body: text }),
      /** Only if a source names them; otherwise leave out. */
      competitors: z.strictObject({ names: names.min(1).max(4), source: sourceIndex }).optional(),
    }),
    /** Any relationship between Roads2Rome, VentureFit Lens or the channel and the company. Paid placements are not allowed. */
    disclosure: z.strictObject({ relationship: z.boolean(), text: text.max(140).optional() }),
    copy: z.strictObject({
      /** Slide 1 headline with one [[accent]] ("Meet {{company}}, …"). Placeholders: {{company}}, {{totalRaised}}. No typed figures. */
      headline: text,
      /** The problem in one line (DarkStatement headline). */
      statement: text.max(90),
      /** Optional phrase on the statement slide's highlight block. */
      highlight: text.max(40).optional(),
    }),
    sources: z.array(spotlightSourceSchema).min(1, "At least one source is required."),
  })
  .superRefine((d, ctx) => {
    const issue = issueFor(ctx);
    const src = (i: number | undefined) => (i === undefined ? undefined : d.sources[i]);

    // Copy: one accent, statement / analysis markup, isUpdate ↔ reason.
    checkStoryCopy(issue, { ...d, context: { analysis: d.context.whyWatch } }, { highlightOptional: true });
    if (/\{\{\s*totalRaised\s*\}\}/.test(d.copy.headline) && !d.funding?.totalRaised) {
      issue(["copy", "headline"], "{{totalRaised}} needs funding.totalRaised (with its source).");
    }

    // Hook.
    const last = d.funding?.lastRound;
    if (d.hook.type === "funding") {
      if (d.hook.text) issue(["hook", "text"], 'A "funding" hook has no text: the sentence is built from funding.lastRound.');
      if (!last) issue(["funding", "lastRound"], 'A "funding" hook needs funding.lastRound (the round that is the hook).');
      else if (last.date !== d.hook.date) issue(["hook", "date"], `hook.date ${d.hook.date} must be the round's date (funding.lastRound.date ${last.date}).`);
    } else if (!d.hook.text) {
      issue(["hook", "text"], `A "${d.hook.type}" hook needs text: one factual sentence about what happened.`);
    } else if (sentenceCount(d.hook.text) !== 1) {
      issue(["hook", "text"], "hook.text is one sentence.");
    }

    // Funding.
    if (d.funding && !d.funding.totalRaised && !d.funding.lastRound) {
      issue(["funding"], "funding needs totalRaised and/or lastRound; leave funding out when nothing is disclosed.");
    }
    const total = d.funding?.totalRaised;
    if (total && last && last.amount !== "undisclosed" && last.amount.currency === total.currency && last.amount.amount > total.amount) {
      issue(["funding", "totalRaised"], "totalRaised is smaller than the last round: the total must include it.");
    }

    // Markets.
    if (d.markets.regions.includes(GLOBAL_REGION) && d.markets.regions.length > 1) {
      issue(["markets", "regions"], '"global" stands alone; don\'t list other regions with it.');
    }

    // Every fact points to a real source.
    checkSourceRefs(
      issue,
      [
        [["company", "profileSource"], d.company.profileSource],
        [["company", "employees", "source"], d.company.employees?.source],
        ...d.company.founders.map((f, i): [(string | number)[], number | undefined] => [["company", "founders", i, "background", "source"], f.background?.source]),
        [["hook", "source"], d.hook.source],
        [["problem", "source"], d.problem.source],
        [["solution", "source"], d.solution.source],
        [["businessModel", "source"], d.businessModel.source],
        [["traction", "customers", "source"], d.traction?.customers?.source],
        ...(d.traction?.facts ?? []).map((f, i): [(string | number)[], number] => [["traction", "facts", i, "source"], f.source]),
        [["funding", "totalRaised", "source"], total?.source],
        [["funding", "lastRound", "source"], last?.source],
        [["markets", "source"], d.markets.source],
        [["context", "competitors", "source"], d.context.competitors?.source],
      ],
      d.sources.length,
    );

    // At least one source besides the company itself.
    if (!d.sources.some((s) => s.type !== "company")) {
      issue(["sources"], 'Needs at least one independent source besides the company itself ("official" from another party, or "media").');
    }

    // Claims that only the company makes are attributed in the copy.
    const claims: [(string | number)[], { text: string; source: number }][] = [
      [["problem"], d.problem],
      [["solution"], d.solution],
      [["businessModel"], d.businessModel],
      ...(d.traction?.facts ?? []).map((f, i): [(string | number)[], { text: string; source: number }] => [["traction", "facts", i], f]),
    ];
    for (const [path, c] of claims) {
      if (src(c.source)?.type === "company" && !ATTRIBUTION.test(c.text)) {
        issue([...path, "text"], `This claim comes only from the company's own source (${src(c.source)!.name}): attribute it ("the company says …", "according to ${d.company.name}"), or back it with an independent source.`);
      }
    }

    // Disclosure: relationships are disclosed; paid placements are not allowed.
    const dis = d.disclosure;
    if (dis.relationship && !dis.text) issue(["disclosure", "text"], "relationship: true needs the disclosure text (who has which relationship with the company).");
    if (!dis.relationship && dis.text) issue(["disclosure", "text"], "Disclosure text is only for relationship: true.");
    if (dis.text && !OWN_BRANDS.test(dis.text)) issue(["disclosure", "text"], "Name who has the relationship (Roads2Rome, VentureFit Lens or Tech & Venture Radar).");
    if (dis.text && PAID_PLACEMENT.test(dis.text)) {
      issue(["disclosure", "text"], "Paid placements are not allowed: a spotlight is never sponsored or paid for. Don't make this post.");
    }
    const copyFields: [(string | number)[], string | undefined][] = [
      [["copy", "headline"], d.copy.headline],
      [["copy", "statement"], d.copy.statement],
      [["copy", "highlight"], d.copy.highlight],
      [["hook", "text"], d.hook.text],
      [["hook", "highlight"], d.hook.highlight],
      [["problem", "text"], d.problem.text],
      [["solution", "text"], d.solution.text],
      [["businessModel", "text"], d.businessModel.text],
      [["context", "whyWatch", "headline"], d.context.whyWatch.headline],
      [["context", "whyWatch", "body"], d.context.whyWatch.body],
      ...(d.traction?.facts ?? []).map((f, i): [(string | number)[], string] => [["traction", "facts", i, "text"], f.text]),
    ];
    for (const [path, s] of copyFields) {
      if (s && OWN_BRANDS.test(s)) issue(path, "Roads2Rome, VentureFit Lens and the channel appear only in disclosure.text.");
    }
  });

export type SpotlightData = z.infer<typeof spotlightDataSchema>;
export type SpotlightDataInput = z.input<typeof spotlightDataSchema>;
export type SpotlightInput = SpotlightData & { file: DataFileName };

/** File slug = company name. */
export const spotlightSlug = (d: Pick<SpotlightData, "company">) => slugify(d.company.name);

/** Samples have no post date in their file name; they use the hook date. */
export const spotlightPostDate = (d: SpotlightInput) => d.file.date ?? d.hook.date;

/** Validates raw JSON + its file name (incl. the hook's age). Throws one readable error listing every problem. */
export const validateSpotlightData = (input: unknown, fileName: string): SpotlightInput => {
  const d = validateStoryFile({
    input,
    fileName,
    schema: spotlightDataSchema,
    what: "spotlight data",
    slugWhat: "company-slug",
    slug: (x) => ({ slug: spotlightSlug(x), from: "company name" }),
    dates: (x) => [
      ["hook.date", x.hook.date],
      ["funding.lastRound.date", x.funding?.lastRound?.date],
    ],
  });
  const age = daysBetween(d.hook.date, spotlightPostDate(d));
  if (age > HOOK_MAX_AGE_DAYS) {
    throw new Error(
      `Invalid spotlight data (${fileName.replace(/^.*[\\/]/, "")}):\n✖ The hook (${d.hook.type}, ${d.hook.date}) is ${age} days old; it must be within ${HOOK_MAX_AGE_DAYS} days of the post date. No recent hook, no spotlight.`,
    );
  }
  return d;
};
