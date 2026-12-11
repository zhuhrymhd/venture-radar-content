/**
 * Investor watch log: data/investor-watch-log.csv, one row per rendered INVESTOR
 * WATCH post (status rendered → published). One post per period + focus: the
 * same period and focus again fails unless isUpdate. Node only. Samples use
 * SAMPLE_WATCH_LOG (out/).
 */

import { assertNotDuplicate, createCsvLog, type LogStatus } from "./csvLog";

export const WATCH_LOG = "data/investor-watch-log.csv";
export const SAMPLE_WATCH_LOG = "out/investor-watch-log.sample.csv";

export const WATCH_LOG_COLUMNS = [
  /** Post date. */
  "date",
  "period_from",
  "period_to",
  /** Region or sector id, empty for all rounds. */
  "focus",
  /** Rounds in the period after the focus filter (computed). */
  "rounds",
  /** Ranked investors, "; "-separated, in rank order. */
  "top_investors",
  "post_id",
  "status",
  "published_date",
] as const;

export type WatchLogRow = Record<(typeof WATCH_LOG_COLUMNS)[number], string> & { status: LogStatus };

const log = createCsvLog(WATCH_LOG_COLUMNS);
export const readWatchLog = (path: string): WatchLogRow[] => log.read(path);
export const upsertWatchLogRow = (path: string, row: WatchLogRow) => log.upsert(path, row);
export const markWatchPublished = (path: string, postId: string, date: string): WatchLogRow => log.markPublished(path, postId, date);

export type WatchDuplicateCandidate = { postId: string; from: string; to: string; focus: string; isUpdate?: boolean; updateReason?: string };

export class WatchDuplicateError extends Error {
  constructor(c: WatchDuplicateCandidate, matches: WatchLogRow[]) {
    super(
      `Duplicate: an investor watch for ${c.from}…${c.to}${c.focus ? ` (focus ${c.focus})` : ""} was already posted:\n` +
        matches.map((m) => `  - ${m.post_id} (posted ${m.date})`).join("\n") +
        `\nIf this is a genuine follow-up (e.g. the log gained rounds for the period), set "isUpdate": true and an "updateReason" in the note file.`,
    );
    this.name = "WatchDuplicateError";
  }
}

/** Same period and focus, any time (a re-render of the same post id doesn't count). */
export const findWatchDuplicates = (rows: WatchLogRow[], c: WatchDuplicateCandidate) =>
  rows.filter((r) => r.post_id !== c.postId && r.period_from === c.from && r.period_to === c.to && r.focus === c.focus);

export const checkWatchDuplicate = (rows: WatchLogRow[], c: WatchDuplicateCandidate): WatchLogRow[] => {
  const matches = findWatchDuplicates(rows, c);
  return assertNotDuplicate(matches, c, () => new WatchDuplicateError(c, matches));
};
