/**
 * {{placeholder}} substitution for computed values (e.g. {{total}}), plus a
 * guard against hand-typed figures where a computed value is required.
 */

import { DataRuleError } from "./totals";

/** {{name}}: letters, then letters or digits ({{total}}, {{stat1}}). */
const PLACEHOLDER = /\{\{\s*([a-zA-Z][a-zA-Z0-9]*)\s*\}\}/g;

export const fillPlaceholders = (text: string, values: Record<string, string>, where: string): string => {
  const out = text.replace(PLACEHOLDER, (_, key: string) => {
    if (!(key in values)) {
      throw new DataRuleError(`${where}: unknown placeholder {{${key}}}. Available: ${Object.keys(values).map((k) => `{{${k}}}`).join(", ") || "none"}.`);
    }
    return values[key];
  });
  if (out.includes("{{") || out.includes("}}")) throw new DataRuleError(`${where}: malformed placeholder in "${text}".`);
  return out;
};

/** Currency symbol/code + number, or number + K/M/B/bn/million/billion, or a percentage. */
const TYPED_FIGURE =
  /([$€£¥₹]\s?\d)|(\b[A-Z]{3}\s?\d)|(\d(?:[\d.,]*)\s?(?:[KMB]|bn|million|billion)\b)|(\d\s?%)/;

/** Throws if text contains a hand-typed amount or percentage. */
export const assertNoTypedFigures = (text: string, where: string, hint: string): void => {
  const m = text.match(TYPED_FIGURE);
  if (m) {
    throw new DataRuleError(`${where}: "${text}" contains a hand-typed figure ("${m[0].trim()}"). ${hint}`);
  }
};

/**
 * Stricter guard for formats whose numbers must all come from structured stats
 * (TECH PULSE; MARKET SIGNAL): besides amounts and percentages it rejects
 * multiples ("3x"), quantities ("18 months", "500 firms"), grouped or decimal
 * numbers ("1,200", "3.5"), number words ("two billion") and bare counts after a
 * quantity word ("the 3 cheapest", "top 10"). Allowed: years
 * (2026), dates, and digits inside names ("GPT-5", "5G", "Article 50"). Use
 * {{placeholders}} for the figures.
 */
const FREE_NUMBER_EXTRA = new RegExp(
  [
    String.raw`\b\d+(?:\.\d+)?\s?[x×](?![\p{L}\d])`,
    String.raw`(?<![\p{L}\d-])\d[\d,.]*\s?(?:per\s?cent|percent|pct|trillion|thousand|hundred|times|fold|-fold|hours?|days?|weeks?|months?|years?|quarters?|companies|firms|startups|businesses|users|customers|jobs|employees|people|workers|developers|countries|members?|states|units|devices|GW|MW|GWh|MWh|TWh|kWh)\b`,
    String.raw`(?<![\p{L}\d.-])\d{1,3}(?:,\d{3})+\b`,
    String.raw`(?<![\p{L}\d.-])\d+\.\d+\b`,
    String.raw`\b(?:million|billion|trillion|thousand|hundreds?|dozens?)\b`,
    // A bare count after a quantity word ("the 3 cheapest", "top 10"), but not a year or a date ("by 9 December").
    String.raw`\b(?:the|top|of|by|to|than|over|under|about|around|nearly|almost|least|some|only|all|these|those|its|their|first|last|next)\s(?!(?:19|20)\d{2}\b)\d+(?![\d,.]*\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\p{L}*)(?![\p{L}\d-])`,
  ].join("|"),
  "iu",
);

/** TYPED_FIGURE stays case-sensitive (currency codes, K/M/B); the extras ignore case. */
const freeNumber = (text: string) => {
  const t = text.replace(PLACEHOLDER, "");
  return t.match(TYPED_FIGURE) ?? t.match(FREE_NUMBER_EXTRA);
};

/** Throws if text contains a free-text number (see FREE_NUMBER_EXTRA and TYPED_FIGURE). */
export const assertNoFreeNumbers = (text: string, where: string, hint: string): void => {
  const m = freeNumber(text);
  if (m) throw new DataRuleError(`${where}: "${text}" contains a free-text number ("${m[0].trim()}"). ${hint}`);
};

/** True when text has no free-text number (for zod refinements). */
export const hasNoFreeNumbers = (text: string) => !freeNumber(text);
