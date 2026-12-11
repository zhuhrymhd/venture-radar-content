/**
 * Coverage rules for formats built from our own logs (MARKET SIGNAL, INVESTOR WATCH).
 *
 * Our logs are NOT the whole market: they hold only the rounds Tech & Venture
 * Radar verified and posted. Every figure computed from them is described as
 * "among rounds covered by Tech & Venture Radar", on the slide source line and
 * in the caption, and never presented as total market data.
 *
 * Coverage also has a start: the funding log only holds rounds from the day we
 * started posting (minus the 48-hour funding-alert scope). A window or comparison
 * period that starts before that would compare our coverage with no coverage,
 * so the builds refuse it (`assertCovered`).
 */

import type { Slide } from "../carousel/schema";
import { addDays, formatDateRange } from "./dates";

export const COVERAGE_PHRASE = "among rounds covered by Tech & Venture Radar";
/** Funding alerts cover rounds announced in the last 48 hours before the post date. */
export const COVERAGE_GRACE_DAYS = 2;

/** "Among rounds covered by Tech & Venture Radar, 1 Sep – 30 Nov 2026 (not the whole market)". */
export const coverageSourceLine = (from: string, to: string, extra?: string) =>
  `Among rounds covered by Tech & Venture Radar, ${formatDateRange(from, to)} (not the whole market)${extra ? `. ${extra}` : ""}`;

/** "Among rounds covered by Tech & Venture Radar" (the fund-log slide says "among funds covered by …"). */
export const hasCoverageNote = (text: string) => /\bamong (rounds|funds) covered by Tech & Venture Radar\b/i.test(text);

/** Source line for a slide built from the fund log. */
export const fundCoverageSourceLine = (from: string, to: string) =>
  `Among funds covered by Tech & Venture Radar, ${formatDateRange(from, to)} (not the whole market)`;

export class CoverageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CoverageError";
  }
}

/** First announcement date the log covers: the earliest post date minus the 48-hour scope. Null for an empty log. */
export const coverageStart = (rows: readonly { date: string }[]): string | null => {
  if (!rows.length) return null;
  const first = rows.map((r) => r.date).sort()[0];
  return addDays(first, -COVERAGE_GRACE_DAYS);
};

/** Throws CoverageError when `from` is before the log's coverage start (`what` names the period, e.g. "the comparison period"). */
export const assertCovered = (rows: readonly { date: string }[], from: string, to: string, what: string) => {
  const start = coverageStart(rows);
  if (!start) throw new CoverageError(`The funding log is empty: there is no coverage for ${what} (${formatDateRange(from, to)}).`);
  if (from < start) {
    throw new CoverageError(
      `The funding log only covers rounds announced from ${start} (first post ${addDays(start, COVERAGE_GRACE_DAYS)}, minus the 48-hour scope). ` +
        `${what[0].toUpperCase()}${what.slice(1)} (${formatDateRange(from, to)}) starts before that, so its figures would reflect when we started logging, not the market. ` +
        `Wait until the log covers it, or choose a later period.`,
    );
  }
};

/**
 * Every Light* data slide's source line, every DarkStatement body and the caption
 * carry the coverage note. Throws CoverageError naming what lacks it.
 */
export const assertCoverageNotes = (slides: readonly Slide[], caption: string) => {
  const missing: string[] = [];
  slides.forEach((sl, i) => {
    const p = sl.props as { source?: string; body?: string };
    if (sl.template.startsWith("Light") && p.source && !hasCoverageNote(p.source)) missing.push(`slide ${i + 1} (${sl.template}) source line`);
    if (sl.template === "DarkStatement" && p.body && !hasCoverageNote(p.body)) missing.push(`slide ${i + 1} (DarkStatement) body`);
  });
  if (!hasCoverageNote(caption)) missing.push("caption");
  if (missing.length) throw new CoverageError(`Coverage note "${COVERAGE_PHRASE}" missing on: ${missing.join(", ")}.`);
};
