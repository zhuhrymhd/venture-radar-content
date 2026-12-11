/**
 * Structured stats (TECH PULSE key numbers; MARKET SIGNAL later) and their
 * formatting. A stat is never typed as text: the number comes from `value`, and
 * `kind` decides how it is written, consistent with the money formatter:
 *
 *   percent   12 → "12%", 13.5 → "13.5%", -4 → "−4%"
 *   money     { value: 4_200_000_000, currency: "EUR" } → "€4.2B" (lib/money.ts)
 *   count     1200 → "1,200", 2_400_000 → "2.4M"
 *   multiple  3.5 → "3.5×"
 *   duration  18 + unit "months" → "18 months", 1 + "year" → "1 year"
 *   versus    9 + versus 3 → "9 vs 3" (current vs previous count; tiles only, for
 *             comparisons on a small base where a % change would mislead)
 */

import { formatMoney, formatScaled } from "./money";

/** Kinds a sourced stat can have (TECH PULSE key stats, MARKET SIGNAL external stat). */
export const STAT_KINDS = ["percent", "money", "count", "multiple", "duration"] as const;
/** Kinds a stat tile can show: the above plus "versus" (computed comparisons only). */
export const TILE_STAT_KINDS = [...STAT_KINDS, "versus"] as const;
export type StatKind = (typeof TILE_STAT_KINDS)[number];

export const DURATION_UNITS = ["hours", "days", "weeks", "months", "years"] as const;
export type DurationUnit = (typeof DURATION_UNITS)[number];

export type StatValue = {
  value: number;
  kind: StatKind;
  /** money only: ISO code. */
  currency?: string;
  /** duration only. */
  unit?: DurationUnit;
  /** versus only: the count compared against (e.g. the previous period). */
  versus?: number;
};

/** Problems with a stat's value / kind / currency / unit combination (empty = valid). */
export const statProblems = (s: StatValue): string[] => {
  const p: string[] = [];
  if (!Number.isFinite(s.value)) p.push("value must be a finite number.");
  if (s.kind === "money" ? !s.currency : s.currency) p.push(s.kind === "money" ? 'kind "money" needs a currency.' : `currency is only for kind "money", not "${s.kind}".`);
  if (s.kind === "duration" ? !s.unit : s.unit) p.push(s.kind === "duration" ? 'kind "duration" needs a unit (hours, days, weeks, months, years).' : `unit is only for kind "duration", not "${s.kind}".`);
  if (s.kind === "versus" ? s.versus === undefined : s.versus !== undefined) p.push(s.kind === "versus" ? 'kind "versus" needs "versus" (the count compared against).' : `versus is only for kind "versus", not "${s.kind}".`);
  const zeroOk = s.kind === "count" || s.kind === "versus";
  if (s.kind !== "percent" && (zeroOk ? s.value < 0 : s.value <= 0)) p.push(`value must be positive for kind "${s.kind}" (only percentages can be negative).`);
  if (zeroOk && !Number.isInteger(s.value)) p.push(`kind "${s.kind}" needs a whole number.`);
  if (s.kind === "versus" && s.versus !== undefined && !(Number.isInteger(s.versus) && s.versus >= 0)) p.push('"versus" must be a whole number of at least 0.');
  return p;
};

const group = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** Formats a structured stat for a tile or a caption. Throws on an invalid combination. */
export const formatStat = (s: StatValue): string => {
  const problems = statProblems(s);
  if (problems.length) throw new Error(`Invalid stat (${s.kind} ${s.value}): ${problems.join(" ")}`);
  switch (s.kind) {
    case "percent": {
      const abs = formatScaled(Math.abs(s.value), Math.abs(s.value) < 10 ? 1 : Math.abs(s.value) < 100 ? 1 : 0);
      return `${s.value < 0 ? "−" : ""}${abs}%`;
    }
    case "money":
      return formatMoney({ amount: s.value, currency: s.currency! });
    case "count":
      if (s.value >= 1e9) return `${formatScaled(s.value / 1e9)}B`;
      if (s.value >= 1e6) return `${formatScaled(s.value / 1e6)}M`;
      return group(s.value);
    case "multiple":
      return `${formatScaled(s.value, 1)}×`;
    case "duration": {
      const unit = s.unit!;
      return `${formatScaled(s.value, 1)} ${s.value === 1 ? unit.slice(0, -1) : unit}`;
    }
    case "versus":
      return `${group(s.value)} vs ${group(s.versus!)}`;
  }
};
