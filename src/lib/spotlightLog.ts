/**
 * Spotlight log: data/spotlight-log.csv, one row per rendered STARTUP SPOTLIGHT
 * post (status rendered → published). Separate from the other logs. Used for the
 * 12-month duplicate rule (by post date). Node only. Samples use
 * SAMPLE_SPOTLIGHT_LOG (out/, git-ignored).
 */

import { SPOTLIGHT_DUPLICATE_WINDOW_DAYS } from "../config/spotlight";
import { assertNotDuplicate, createCsvLog, findLogDuplicates, nameKey, type LogStatus } from "./csvLog";

export const SPOTLIGHT_LOG = "data/spotlight-log.csv";
export const SAMPLE_SPOTLIGHT_LOG = "out/spotlight-log.sample.csv";

export const SPOTLIGHT_LOG_COLUMNS = [
  /** Post date: the 12-month window counts from here. */
  "date",
  "company",
  /** funding | launch | expansion | customer | partnership | award */
  "hook_type",
  "regions",
  "sectors",
  /** The hook's source. */
  "source_name",
  "source_url",
  "post_id",
  /** rendered | published (the post) */
  "status",
  "published_date",
] as const;

export type SpotlightLogRow = Record<(typeof SPOTLIGHT_LOG_COLUMNS)[number], string> & { status: LogStatus };

const log = createCsvLog(SPOTLIGHT_LOG_COLUMNS);
export const readSpotlightLog = (path: string): SpotlightLogRow[] => log.read(path);
export const upsertSpotlightLogRow = (path: string, row: SpotlightLogRow) => log.upsert(path, row);
export const markSpotlightPublished = (path: string, postId: string, date: string): SpotlightLogRow => log.markPublished(path, postId, date);

export type SpotlightDuplicateCandidate = { postId: string; company: string; postDate: string; isUpdate?: boolean; updateReason?: string };

export class SpotlightDuplicateError extends Error {
  constructor(c: SpotlightDuplicateCandidate, matches: SpotlightLogRow[]) {
    super(
      `Duplicate: ${c.company} was already spotlighted within ${SPOTLIGHT_DUPLICATE_WINDOW_DAYS} days (12 months):\n` +
        matches.map((m) => `  - ${m.post_id} (posted ${m.date}, hook: ${m.hook_type})`).join("\n") +
        `\nIf a new spotlight is genuinely warranted, set "isUpdate": true and an "updateReason" in the data file.`,
    );
    this.name = "SpotlightDuplicateError";
  }
}

/** Same company (ignoring case and punctuation) posted within 12 months (a re-render of the same post id doesn't count). */
export const findSpotlightDuplicates = (rows: SpotlightLogRow[], c: SpotlightDuplicateCandidate): SpotlightLogRow[] =>
  findLogDuplicates(
    rows,
    { postId: c.postId, announcedDate: c.postDate },
    SPOTLIGHT_DUPLICATE_WINDOW_DAYS,
    (r) => nameKey(r.company) === nameKey(c.company),
    (r) => r.date,
  );

/** Throws SpotlightDuplicateError unless the candidate is an update with a reason. Returns the matches. */
export const checkSpotlightDuplicate = (rows: SpotlightLogRow[], c: SpotlightDuplicateCandidate): SpotlightLogRow[] => {
  const matches = findSpotlightDuplicates(rows, c);
  return assertNotDuplicate(matches, c, () => new SpotlightDuplicateError(c, matches));
};
