/**
 * Tech pulse log: data/tech-pulse-log.csv, one row per rendered TECH PULSE post
 * (status rendered → published). Separate from the other logs. Used for the
 * 30-day duplicate rule (same topic slug, by post date). Node only. Samples use
 * SAMPLE_PULSE_LOG (out/, git-ignored).
 */

import { PULSE_DUPLICATE_WINDOW_DAYS } from "../config/techPulse";
import { assertNotDuplicate, createCsvLog, findLogDuplicates, type LogStatus } from "./csvLog";

export const PULSE_LOG = "data/tech-pulse-log.csv";
export const SAMPLE_PULSE_LOG = "out/tech-pulse-log.sample.csv";

export const PULSE_LOG_COLUMNS = [
  /** Post date: the 30-day window counts from here. */
  "date",
  "topic_slug",
  /** Canonical sectors, most defining first ("; "-separated). */
  "sector",
  "regions",
  /** All source names / URLs, "; "-separated, in data-file order. */
  "source_names",
  "source_urls",
  "post_id",
  /** rendered | published (the post) */
  "status",
  "published_date",
] as const;

export type PulseLogRow = Record<(typeof PULSE_LOG_COLUMNS)[number], string> & { status: LogStatus };

const log = createCsvLog(PULSE_LOG_COLUMNS);
export const readPulseLog = (path: string): PulseLogRow[] => log.read(path);
export const upsertPulseLogRow = (path: string, row: PulseLogRow) => log.upsert(path, row);
export const markPulsePublished = (path: string, postId: string, date: string): PulseLogRow => log.markPublished(path, postId, date);

export type PulseDuplicateCandidate = { postId: string; topicSlug: string; postDate: string; isUpdate?: boolean; updateReason?: string };

export class PulseDuplicateError extends Error {
  constructor(c: PulseDuplicateCandidate, matches: PulseLogRow[]) {
    super(
      `Duplicate: topic "${c.topicSlug}" was already posted within ${PULSE_DUPLICATE_WINDOW_DAYS} days:\n` +
        matches.map((m) => `  - ${m.post_id} (posted ${m.date})`).join("\n") +
        `\nIf this is a genuine follow-up (e.g. the proposal was adopted), set "isUpdate": true and an "updateReason" in the data file.`,
    );
    this.name = "PulseDuplicateError";
  }
}

/** Same topic slug posted within 30 days (a re-render of the same post id doesn't count). */
export const findPulseDuplicates = (rows: PulseLogRow[], c: PulseDuplicateCandidate): PulseLogRow[] =>
  findLogDuplicates(rows, { postId: c.postId, announcedDate: c.postDate }, PULSE_DUPLICATE_WINDOW_DAYS, (r) => r.topic_slug === c.topicSlug, (r) => r.date);

/** Throws PulseDuplicateError unless the candidate is an update with a reason. Returns the matches. */
export const checkPulseDuplicate = (rows: PulseLogRow[], c: PulseDuplicateCandidate): PulseLogRow[] => {
  const matches = findPulseDuplicates(rows, c);
  return assertNotDuplicate(matches, c, () => new PulseDuplicateError(c, matches));
};
