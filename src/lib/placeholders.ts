/**
 * {{placeholder}} substitution for computed values (e.g. {{total}}), plus a
 * guard against hand-typed figures where a computed value is required.
 */

import { DataRuleError } from "./totals";

const PLACEHOLDER = /\{\{\s*([a-zA-Z]+)\s*\}\}/g;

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
