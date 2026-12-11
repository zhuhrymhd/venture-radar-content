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
 */

import { formatMoney, formatScaled } from "./money";

export const STAT_KINDS = ["percent", "money", "count", "multiple", "duration"] as const;
export type StatKind = (typeof STAT_KINDS)[number];

export const DURATION_UNITS = ["hours", "days", "weeks", "months", "years"] as const;
export type DurationUnit = (typeof DURATION_UNITS)[number];

export type StatValue = {
  value: number;
  kind: StatKind;
  /** money only: ISO code. */
  currency?: string;
  /** duration only. */
  unit?: DurationUnit;
};

/** Problems with a stat's value / kind / currency / unit combination (empty = valid). */
export const statProblems = (s: StatValue): string[] => {
  const p: string[] = [];
  if (!Number.isFinite(s.value)) p.push("value must be a finite number.");
  if (s.kind === "money" ? !s.currency : s.currency) p.push(s.kind === "money" ? 'kind "money" needs a currency.' : `currency is only for kind "money", not "${s.kind}".`);
  if (s.kind === "duration" ? !s.unit : s.unit) p.push(s.kind === "duration" ? 'kind "duration" needs a unit (hours, days, weeks, months, years).' : `unit is only for kind "duration", not "${s.kind}".`);
  if (s.kind !== "percent" && s.value <= 0 && !(s.kind === "count" && s.value === 0)) p.push(`value must be positive for kind "${s.kind}" (only percentages can be negative).`);
  if (s.kind === "count" && !Number.isInteger(s.value)) p.push('kind "count" needs a whole number.');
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
  }
};
