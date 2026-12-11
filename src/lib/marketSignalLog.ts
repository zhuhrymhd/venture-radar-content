/**
 * Market signal log: data/market-signal-log.csv, one row per rendered MARKET
 * SIGNAL post (status rendered → published). Used for the 30-day duplicate rule
 * (same theme slug, by post date). Node only. Samples use SAMPLE_SIGNAL_LOG (out/).
 */

import { SIGNAL_DUPLICATE_WINDOW_DAYS } from "../config/marketSignal";
import { assertNotDuplicate, createCsvLog, findLogDuplicates, type LogStatus } from "./csvLog";

export const SIGNAL_LOG = "data/market-signal-log.csv";
export const SAMPLE_SIGNAL_LOG = "out/market-signal-log.sample.csv";

export const SIGNAL_LOG_COLUMNS = [
  /** Post date: the 30-day window counts from here. */
  "date",
  "theme_slug",
  "window_from",
  "window_to",
  /** Matching rounds in the window (computed). */
  "rounds",
  /** The theme filter in words (the data file has the exact filter). */
  "filter",
  "post_id",
  "status",
  "published_date",
] as const;

export type SignalLogRow = Record<(typeof SIGNAL_LOG_COLUMNS)[number], string> & { status: LogStatus };

const log = createCsvLog(SIGNAL_LOG_COLUMNS);
export const readSignalLog = (path: string): SignalLogRow[] => log.read(path);
export const upsertSignalLogRow = (path: string, row: SignalLogRow) => log.upsert(path, row);
export const markSignalPublished = (path: string, postId: string, date: string): SignalLogRow => log.markPublished(path, postId, date);

export type SignalDuplicateCandidate = { postId: string; themeSlug: string; postDate: string; isUpdate?: boolean; updateReason?: string };

export class SignalDuplicateError extends Error {
  constructor(c: SignalDuplicateCandidate, matches: SignalLogRow[]) {
    super(
      `Duplicate: theme "${c.themeSlug}" was already posted within ${SIGNAL_DUPLICATE_WINDOW_DAYS} days:\n` +
        matches.map((m) => `  - ${m.post_id} (posted ${m.date}, window ${m.window_from}…${m.window_to})`).join("\n") +
        `\nIf this is a genuine follow-up, set "isUpdate": true and an "updateReason" in the data file.`,
    );
    this.name = "SignalDuplicateError";
  }
}

export const findSignalDuplicates = (rows: SignalLogRow[], c: SignalDuplicateCandidate): SignalLogRow[] =>
  findLogDuplicates(rows, { postId: c.postId, announcedDate: c.postDate }, SIGNAL_DUPLICATE_WINDOW_DAYS, (r) => r.theme_slug === c.themeSlug, (r) => r.date);

export const checkSignalDuplicate = (rows: SignalLogRow[], c: SignalDuplicateCandidate): SignalLogRow[] => {
  const matches = findSignalDuplicates(rows, c);
  return assertNotDuplicate(matches, c, () => new SignalDuplicateError(c, matches));
};
