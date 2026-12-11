/**
 * Props schemas for every slide template (zod, strict: unknown fields are
 * rejected, so e.g. a DarkHero can't carry a body or chips).
 * Template prop TYPES are inferred from these, so schema and component agree.
 */

import { z } from "zod";
import { DURATION_UNITS, statProblems, TILE_STAT_KINDS } from "../lib/stats";

const text = z.string().trim().min(1);
const currency = z.string().regex(/^[A-Z]{3}$/, "Use a 3-letter ISO currency code, e.g. EUR");

export const moneySchema = z.strictObject({
  amount: z.number().positive(),
  currency,
});

export const fxSchema = z.strictObject({
  base: currency,
  rates: z.record(currency, z.number().positive()),
  rateDate: z.iso.date(),
  source: text,
});

/** Slide 1. Logo + Label + Headline + optional HighlightBlock + SwipeHint. Nothing else. */
export const darkHeroSchema = z.strictObject({
  label: text,
  headline: text,
  highlight: text.optional(),
});

/** McKinsey slide-2 style statement. No logo. */
export const darkStatementSchema = z.strictObject({
  headline: text,
  /** Phrase on the highlight block. Optional (STARTUP SPOTLIGHT may show the problem without one). */
  highlight: text.optional(),
  body: text,
});

/** Funding / deal / fund details on white. */
export const lightFactsSchema = z
  .strictObject({
    label: text,
    chips: z.array(text).max(3).optional(),
    money: moneySchema.optional(),
    /** Instead of money when no figure was disclosed: the word itself, never a number. */
    figureText: z.enum(["Undisclosed"]).optional(),
    moneyLabel: text.optional(),
    /** 2–7 rows; the SafeArea check fails the render if they don't fit. */
    facts: z.array(z.strictObject({ label: text, value: text })).min(2).max(7),
    body: text.optional(),
    source: text,
  })
  .refine((p) => !(p.money && p.figureText), {
    message: 'Set at most one of "money" (a structured amount) or "figureText" ("Undisclosed").',
    path: ["money"],
  })
  .refine((p) => Boolean(p.money || p.figureText) || !p.moneyLabel, {
    message: '"moneyLabel" labels the big number: set "money" or "figureText", or leave the label out (a slide without a big number).',
    path: ["moneyLabel"],
  });

/** Ranking on white. Use {{total}} / {{count}} in the headline for computed values. */
export const RANK_COUNT_UNITS = ["rounds", "deals", "funds"] as const;

/** A ranked row: by amount (`money`) or by a count (`count` + `countUnit`, e.g. an investor's rounds). */
const rankItemSchema = z
  .strictObject({
    /** Row title: the company, or the investor for a count ranking. */
    company: text,
    money: moneySchema.optional(),
    count: z.number().int().positive().optional(),
    countUnit: z.enum(RANK_COUNT_UNITS).optional(),
    descriptor: text.optional(),
  })
  .refine((i) => (i.money ? 1 : 0) + (i.count !== undefined ? 1 : 0) === 1, {
    message: 'Each item needs exactly one of "money" (ranked by amount) or "count" (ranked by a count).',
    path: ["money"],
  })
  .refine((i) => (i.count !== undefined) === Boolean(i.countUnit), {
    message: '"countUnit" goes with "count" (and only with it).',
    path: ["countUnit"],
  });

export const lightRankingSchema = z
  .strictObject({
    label: text,
    headline: text,
    items: z.array(rankItemSchema).min(1).max(5),
    fx: fxSchema.optional(),
    source: text,
  })
  .refine((p) => p.items.every((i) => Boolean(i.money)) || p.items.every((i) => i.count !== undefined), {
    message: "A ranking is by amount or by count, not both: every item needs the same kind.",
    path: ["items"],
  })
  .refine((p) => !p.fx || p.items.every((i) => Boolean(i.money)), { message: '"fx" is only for rankings by amount.', path: ["fx"] })
  .refine((p) => p.items.every((i) => Boolean(i.money)) || !/\{\{\s*total\s*\}\}/.test(p.headline), {
    message: "{{total}} is only for rankings by amount.",
    path: ["headline"],
  });

/** Context or analysis on white. Analysis must be labelled "Analysis". */
export const lightTextSchema = z
  .strictObject({
    label: text,
    kind: z.enum(["context", "analysis"]),
    headline: text,
    body: text,
    source: text,
  })
  .refine((p) => p.kind !== "analysis" || /^analysis\b/i.test(p.label), {
    message: 'Opinion/analysis slides must have a label starting with "Analysis".',
    path: ["label"],
  });

/** Event list on white: up to 4 events per slide (EVENT RADAR). */
export const lightEventListSchema = z.strictObject({
  label: text,
  events: z
    .array(
      z.strictObject({
        name: text,
        startDate: z.iso.date(),
        endDate: z.iso.date(),
        city: text,
        country: text,
        audience: text.max(24),
      }),
    )
    .min(1)
    .max(4),
  source: text,
});

/** Fund list on white (THE WEEK IN VC): firm, fund, size type, size or none (undisclosed). Not ranked, no total. */
export const lightFundListSchema = z.strictObject({
  label: text,
  headline: text,
  funds: z
    .array(z.strictObject({ firm: text, fund: text, sizeType: text.max(24), money: moneySchema.optional() }))
    .min(1)
    .max(5),
  source: text,
});

/**
 * One stat tile: the number is structured (value + kind, plus currency / unit) and
 * formatted by lib/stats.ts, never typed. `label` reads after the number ("of EU firms
 * used AI"); `tag` is the small "as of / source" line ("2025 · Eurostat").
 */
export const statTileSchema = z
  .strictObject({
    value: z.number(),
    kind: z.enum(TILE_STAT_KINDS),
    currency: currency.optional(),
    unit: z.enum(DURATION_UNITS).optional(),
    /** kind "versus" only: the count compared against ("9 vs 3"). */
    versus: z.number().optional(),
    label: text.max(60),
    tag: text.max(48),
  })
  .superRefine((s, ctx) => {
    for (const message of statProblems(s)) ctx.addIssue({ code: "custom", message, path: ["value"] });
  });

/** Key numbers on white (TECH PULSE; MARKET SIGNAL): label, optional headline, 2–4 stat tiles, source. */
export const lightStatGridSchema = z.strictObject({
  label: text,
  headline: text.optional(),
  stats: z.array(statTileSchema).min(2, "A stat grid needs 2–4 stats.").max(4, "A stat grid needs 2–4 stats."),
  source: text,
});

const NO_SALES = /roads\s*2\s*rome|venture\s*fit/i;

/** Last slide. Handle and tagline come from src/config/channel.ts; sources from the post. */
export const outroSchema = z.strictObject({
  tagline: text
    .refine((t) => !NO_SALES.test(t), "The Outro must not promote Roads2Rome or VentureFit Lens.")
    .optional(),
  /** Short summary instead of listing every source name (e.g. "Organizer websites"). Full list stays in the post JSON. */
  sourcesSummary: text.max(120).optional(),
  /**
   * Disclosure line above the sources (STARTUP SPOTLIGHT, when Roads2Rome, VentureFit
   * Lens or the channel has a relationship with the company). The only place those
   * names may appear on the Outro.
   */
  disclosure: text.max(140).optional(),
});

export type DarkHeroProps = z.infer<typeof darkHeroSchema>;
export type DarkStatementProps = z.infer<typeof darkStatementSchema>;
export type LightFactsProps = z.infer<typeof lightFactsSchema>;
export type LightRankingProps = z.infer<typeof lightRankingSchema>;
export type LightTextProps = z.infer<typeof lightTextSchema>;
export type OutroProps = z.infer<typeof outroSchema>;
export type LightEventListProps = z.infer<typeof lightEventListSchema>;
export type LightFundListProps = z.infer<typeof lightFundListSchema>;
export type StatTileProps = z.infer<typeof statTileSchema>;
export type LightStatGridProps = z.infer<typeof lightStatGridSchema>;
