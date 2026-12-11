/**
 * INVESTOR WATCH inputs: a period (default a calendar month), an optional focus
 * (a region or a sector) and an optional note file
 * data/investor-watch/<period-id>[-<focus>].json with the analysis (opinion).
 * Everything else is computed from the funding log and the fund log.
 */

import { z } from "zod";
import { REGION_IDS, REGIONS, type Region } from "../../config/funding";
import { WATCH_MAX_PERIOD_DAYS } from "../../config/investorWatch";
import { SECTOR_IDS, SECTORS, type Sector } from "../../config/sectors";
import { accentCount, text } from "../../lib/dataFile";
import { addDays, daysBetween, formatDateRange } from "../../lib/dates";
import { hasNoFreeNumbers } from "../../lib/placeholders";
import type { RoundFilter } from "../../lib/roundFilter";

export class WatchDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WatchDataError";
  }
}

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export type Period = { id: string; from: string; to: string; label: string; month: boolean };

/** "2026-11" → the calendar month; "2026-10-01..2026-12-31" → a custom period (max 92 days). */
export const parsePeriod = (arg: string): Period => {
  const m = arg.match(/^(\d{4})-(\d{2})$/);
  if (m) {
    const month = Number(m[2]);
    if (month < 1 || month > 12) throw new WatchDataError(`"${arg}" is not a month (YYYY-MM).`);
    const from = `${m[1]}-${m[2]}-01`;
    const next = month === 12 ? `${Number(m[1]) + 1}-01-01` : `${m[1]}-${String(month + 1).padStart(2, "0")}-01`;
    return { id: arg, from, to: addDays(next, -1), label: `${MONTH_NAMES[month - 1]} ${m[1]}`, month: true };
  }
  const r = arg.match(/^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/);
  if (!r || Number.isNaN(Date.parse(r[1])) || Number.isNaN(Date.parse(r[2]))) {
    throw new WatchDataError(`Period "${arg}": use a month (2026-11) or a range (2026-10-01..2026-12-31).`);
  }
  const [, from, to] = r;
  if (to < from) throw new WatchDataError(`Period "${arg}": the end is before the start.`);
  const days = daysBetween(from, to) + 1;
  if (days > WATCH_MAX_PERIOD_DAYS) throw new WatchDataError(`Period "${arg}" is ${days} days; an investor watch covers at most ${WATCH_MAX_PERIOD_DAYS} (a quarter).`);
  return { id: `${from}-to-${to}`, from, to, label: formatDateRange(from, to), month: false };
};

export type Focus = { id: string; kind: "region" | "sector"; label: string; filter: RoundFilter };

/** A region id (europe, north-america, middle-east) or a sector id from src/config/sectors.ts. */
export const parseFocus = (id: string | undefined): Focus | null => {
  if (!id) return null;
  if ((REGION_IDS as readonly string[]).includes(id) && id !== "other") {
    return { id, kind: "region", label: REGIONS[id as Region].label ?? id, filter: { regions: [id as Region] } };
  }
  if ((SECTOR_IDS as readonly string[]).includes(id)) return { id, kind: "sector", label: SECTORS[id as Sector].label, filter: { sectors: [id as Sector] } };
  throw new WatchDataError(`Focus "${id}" is neither a region (${REGION_IDS.filter((r) => r !== "other").join(", ")}) nor a sector id from src/config/sectors.ts.`);
};

/** Note file id: <period-id>[-<focus>]. */
export const noteId = (period: Period, focus: Focus | null) => `${period.id}${focus ? `-${focus.id}` : ""}`;

const noFigures = (s: string) => hasNoFreeNumbers(s);

export const watchNoteSchema = z
  .strictObject({
    sample: z.boolean().optional(),
    /** Opinion → "Analysis" slide + "Our read:". No figures: counts come from the log. */
    analysis: z
      .strictObject({
        headline: text.max(80, "Keep it under 80 characters."),
        body: text.max(150, "Keep it under 150 characters: it is the 3-line Analysis body."),
      })
      .optional(),
    /** Set with updateReason to post the same period + focus again. */
    isUpdate: z.boolean().optional(),
    updateReason: text.optional(),
  })
  .superRefine((n, ctx) => {
    if (n.analysis) {
      if (accentCount(n.analysis.headline) < 0) ctx.addIssue({ code: "custom", path: ["analysis", "headline"], message: "Unbalanced [[ ]]." });
      for (const k of ["headline", "body"] as const) {
        if (!noFigures(n.analysis[k])) {
          ctx.addIssue({ code: "custom", path: ["analysis", k], message: `"${n.analysis[k]}" contains a free-text number. Counts come from the log; keep the analysis qualitative.` });
        }
      }
    }
    if (n.isUpdate && !n.updateReason) ctx.addIssue({ code: "custom", path: ["updateReason"], message: 'isUpdate: true needs an "updateReason".' });
    if (n.updateReason && !n.isUpdate) ctx.addIssue({ code: "custom", path: ["isUpdate"], message: "updateReason is set but isUpdate is not true." });
  });

export type WatchNote = z.infer<typeof watchNoteSchema>;
