/**
 * DEAL WATCH input: one data file per deal (acquisition, merger, IPO, SPAC
 * listing, secondary sale), data/deals/<YYYY-MM-DD>-<slug>.json (samples:
 * sample-<slug>.json). The slug is the target's name (acquisition/merger) or the
 * company's name (IPO, SPAC, secondary sale). The format builds the carousel and
 * caption from this; agents never assemble slides.
 */

import { z } from "zod";
import {
  DEAL_STATUS_IDS,
  DEAL_STATUSES,
  DEAL_TYPE_IDS,
  DEAL_TYPES,
  FIGURE_TYPE_IDS,
  FIGURE_TYPES,
  FIGURES_BY_TYPE,
  STATUSES_BY_TYPE,
  type DealType,
} from "../../config/deals";
import { REGION_IDS } from "../../config/funding";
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
  slugify,
  sourced,
  sourceIndex,
  sourceSchema,
  text,
  validateStoryFile,
  type DataFileName,
} from "../../lib/dataFile";
import { sentenceCount } from "../../lib/text";

const party = z.strictObject({
  name: text,
  hq,
  website: z.url({ protocol: /^https?$/ }).optional(),
});

/** The company the post is about (target, or the listing / selling company): needs a oneLiner. */
const subject = party.extend({
  /** Completes "<Company> …", e.g. "builds fraud detection for banks". Max 15 words. */
  oneLiner,
});

export const dealValueSchema = z.union([
  z.literal("undisclosed"),
  z.strictObject({
    amount: z.number().positive(),
    currency,
    /** What the figure measures: dealValue (price paid), amountRaised (IPO / SPAC proceeds) or valuation. */
    figure: z.enum(FIGURE_TYPE_IDS),
  }),
]);

/** Which party fields each deal type uses (others are rejected). */
const PARTY_FIELDS: Record<DealType, { required: string[]; optional: string[] }> = {
  acquisition: { required: ["acquirer", "target"], optional: [] },
  merger: { required: ["acquirer", "target"], optional: [] },
  ipo: { required: ["company", "exchange"], optional: ["ticker"] },
  spac: { required: ["company", "exchange"], optional: ["ticker", "spacName"] },
  "secondary-sale": { required: ["company", "sellers", "buyers"], optional: [] },
};

export const dealDataSchema = z
  .strictObject({
    /** true only for sample files (sample-*.json). Samples never enter the real deal log. */
    sample: z.boolean().optional(),
    /** Set with updateReason to post a follow-up (e.g. announced → completed) on a deal logged within 180 days. */
    isUpdate: z.boolean().optional(),
    updateReason: text.optional(),
    dealType: z.enum(DEAL_TYPE_IDS),
    parties: z.strictObject({
      /** acquisition / merger */
      acquirer: party.optional(),
      target: subject.optional(),
      /** ipo / spac / secondary-sale */
      company: subject.optional(),
      /** ipo / spac: exchange name as the exchange writes it, e.g. "Nasdaq Stockholm". */
      exchange: text.optional(),
      /** ipo / spac: optional until listed. */
      ticker: text.max(12).optional(),
      /** spac: the SPAC's name, if stated. */
      spacName: text.optional(),
      /** secondary-sale: confirmed names only. */
      sellers: names.min(1).optional(),
      buyers: names.min(1).optional(),
    }),
    /** A disclosed figure with its type, or "undisclosed". Never typed as text. */
    value: dealValueSchema,
    status: z.enum(DEAL_STATUS_IDS),
    /** When the deal was first announced (agreement signed, IPO announced). Later dates have their own fields. */
    announcedDate: isoDate,
    /** status "completed" only, and only if a source states the date: when the deal closed, with that source's index. */
    completedDate: z.strictObject({ date: isoDate, source: sourceIndex }).optional(),
    /** ipo / spac: first trading day; required when status is "listed". */
    listingDate: isoDate.optional(),
    /** Only when a source states it, e.g. "Q1 2027" or "the first half of 2027". */
    expectedClose: z.strictObject({ text: text.max(30), source: sourceIndex }).optional(),
    /** true when only media sources exist: the headline must say "reportedly". */
    reported: z.boolean().default(false),
    /**
     * true when the target / listing company is a startup or a venture-backed
     * private company: adds #Exit, #VentureCapital and the startup region tags.
     * false (default) for established or already-listed companies.
     */
    startupExit: z.boolean().default(false),
    tags: z.strictObject({
      sector: z.array(z.enum(SECTOR_IDS)).min(1).max(3),
      /** 1–2 regions; a cross-border deal lists both (acquirer's and target's). */
      region: z
        .array(z.enum(REGION_IDS))
        .min(1)
        .max(2)
        .refine((a) => new Set(a).size === a.length, "Duplicate region"),
    }),
    context: z.strictObject({
      /** The companies' own stated reason, written as attributed fact ("Acme said the deal…"), with its source. */
      rationale: sourced.optional(),
      /** 1–2 factual sentences. */
      whyItMatters: text.refine((s) => sentenceCount(s) >= 1 && sentenceCount(s) <= 2, "whyItMatters must be 1–2 sentences."),
      /** Index (0-based) into `sources` of the source that backs whyItMatters. */
      whyItMattersSource: sourceIndex,
      /** Opinion. Becomes an "Analysis" slide and an "Our read:" paragraph. */
      analysis: z.strictObject({ headline: text, body: text }).optional(),
    }),
    copy: z.strictObject({
      /** Slide 1 headline with one [[accent]]. Placeholders: {{acquirer}}, {{target}}, {{company}}, {{value}}. No typed figures. */
      headline: text,
      /** Optional DarkStatement slide (needs `highlight` and context.rationale, which becomes its body). */
      statement: text.optional(),
      highlight: text.max(40).optional(),
    }),
    sources: z.array(sourceSchema).min(1, "At least one source is required."),
  })
  .superRefine((d, ctx) => {
    const issue = issueFor(ctx);
    const type = DEAL_TYPES[d.dealType].label;

    // Parties per deal type.
    const fields = PARTY_FIELDS[d.dealType];
    for (const f of fields.required) {
      if (d.parties[f as keyof typeof d.parties] === undefined) issue(["parties", f], `${type} needs parties.${f}.`);
    }
    for (const f of Object.keys(d.parties)) {
      if (!fields.required.includes(f) && !fields.optional.includes(f)) {
        issue(["parties", f], `parties.${f} is not used for ${d.dealType}. Allowed: ${[...fields.required, ...fields.optional].join(", ")}.`);
      }
    }

    // Status and figure type per deal type.
    if (!STATUSES_BY_TYPE[d.dealType].includes(d.status)) {
      issue(["status"], `"${d.status}" is not a status for ${d.dealType}. Allowed: ${STATUSES_BY_TYPE[d.dealType].join(", ")}.`);
    }
    if (d.value !== "undisclosed" && !FIGURES_BY_TYPE[d.dealType].includes(d.value.figure)) {
      issue(
        ["value", "figure"],
        `A ${FIGURE_TYPES[d.value.figure].label.toLowerCase()} figure doesn't fit a ${d.dealType}. Allowed: ${FIGURES_BY_TYPE[d.dealType].join(", ")}. ` +
          "Check what the source's number measures (price paid, money raised or valuation).",
      );
    }

    // Listing details.
    if (d.status === "listed" && !d.listingDate) issue(["listingDate"], 'status "listed" needs listingDate (first trading day).');
    if (d.status === "listed" && !d.parties.ticker) issue(["parties", "ticker"], 'status "listed" needs parties.ticker.');
    if (d.listingDate && d.dealType !== "ipo" && d.dealType !== "spac") issue(["listingDate"], "listingDate is only for ipo / spac.");
    if (d.listingDate && d.listingDate < d.announcedDate) issue(["listingDate"], "listingDate is before announcedDate.");
    if (d.completedDate && d.status !== "completed") issue(["completedDate"], 'completedDate is only for status "completed".');
    if (d.completedDate && d.completedDate.date < d.announcedDate) issue(["completedDate", "date"], "completedDate is before announcedDate.");
    if (d.expectedClose && ["completed", "listed", "withdrawn"].includes(d.status)) {
      issue(["expectedClose"], `expectedClose doesn't apply to a deal that is ${DEAL_STATUSES[d.status].label.toLowerCase()}.`);
    }

    // Copy.
    checkStoryCopy(issue, d);
    if (d.value === "undisclosed" && /\{\{\s*value\s*\}\}/.test(d.copy.headline)) {
      issue(["copy", "headline"], 'The value is "undisclosed": the headline can\'t use {{value}}.');
    }
    if (d.copy.statement && !d.context.rationale) {
      issue(["context", "rationale"], "The statement slide shows the stated rationale: add context.rationale (with its source).");
    }

    // Every sourced statement points to a real source.
    checkSourceRefs(
      issue,
      [
        [["context", "whyItMattersSource"], d.context.whyItMattersSource],
        [["context", "rationale", "source"], d.context.rationale?.source],
        [["expectedClose", "source"], d.expectedClose?.source],
        [["completedDate", "source"], d.completedDate?.source],
      ],
      d.sources.length,
    );

    checkReportedRule(issue, {
      reported: d.reported,
      headline: d.copy.headline,
      sources: d.sources,
      flag: "reported: true",
      officialWhat: "company, acquirer, exchange or regulator filing",
      otherwise: 'set "reported": true',
    });
  });

export type DealData = z.infer<typeof dealDataSchema>;
export type DealDataInput = z.input<typeof dealDataSchema>;
export type DealInput = DealData & { file: DataFileName };

/** The company the post is about: target (acquisition, merger) or company (IPO, SPAC, secondary sale). */
export const subjectOf = (d: DealData) => (d.parties.target ?? d.parties.company)!;

/** Validates raw JSON + its file name. Throws one readable error listing every problem. */
export const validateDealData = (input: unknown, fileName: string): DealInput =>
  validateStoryFile({
    input,
    fileName,
    schema: dealDataSchema,
    what: "deal data",
    slugWhat: "slug",
    slug: (d) => ({ slug: slugify(subjectOf(d).name), from: `${d.parties.target ? "target" : "company"} name` }),
    dates: (d) => [
      ["announcedDate", d.announcedDate],
      ["completedDate", d.completedDate?.date],
      ["listingDate", d.listingDate],
    ],
  });

/** Principal parties in role order, for the deal log and the duplicate rule. */
export const partiesOf = (d: DealData): string[] =>
  d.parties.acquirer
    ? [d.parties.acquirer.name, d.parties.target!.name]
    : [d.parties.company!.name, ...(d.parties.sellers ?? []), ...(d.parties.buyers ?? [])];
