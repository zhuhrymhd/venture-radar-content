/**
 * Funding log: data/funding-log.csv, one row per rendered funding alert
 * (status rendered → published). Used for the duplicate check and by THE WEEK IN VC.
 * Node only (file access). Samples use a separate log (SAMPLE_FUNDING_LOG).
 */

import { assertNotDuplicate, createCsvLog, findLogDuplicates, nameKey, type LogStatus } from "./csvLog";

export { parseCsv } from "./csvLog";
export type { LogStatus } from "./csvLog";

export const FUNDING_LOG = "data/funding-log.csv";
/** Samples and tests never touch the real log. out/ is git-ignored. */
export const SAMPLE_FUNDING_LOG = "out/funding-log.sample.csv";
export const DUPLICATE_WINDOW_DAYS = 90;

export const LOG_COLUMNS = [
  "date",
  "announced_date",
  "company",
  "stage",
  "amount",
  "currency",
  "lead_investors",
  /** All confirmed investors (leads first, then the others), "; "-separated. Empty = none confirmed. */
  "investors",
  "region",
  "sectors",
  /** The company's oneLiner ("automates customs paperwork …"): MARKET SIGNAL keyword filters read it. */
  "one_liner",
  "source_url",
  "source_name",
  "post_id",
  "status",
  "published_date",
] as const;

export type LogRow = Record<(typeof LOG_COLUMNS)[number], string> & { status: LogStatus };

/** Columns added later; older logs without them read as status "rendered", no published date. */
const log = createCsvLog(LOG_COLUMNS, { status: "rendered", published_date: "", source_name: "", investors: "", one_liner: "" });

/** Columns the analysis formats need; logs written before they existed must be backfilled (npm run log:backfill). */
export const ANALYSIS_COLUMNS = ["investors", "one_liner"] as const;

export const readLog = (path: string): LogRow[] => log.read(path);
export const writeLog = (path: string, rows: LogRow[]) => log.write(path, rows);
export const upsertLogRow = (path: string, row: LogRow) => log.upsert(path, row);
export const markPublished = (path: string, postId: string, date: string): LogRow => log.markPublished(path, postId, date);

/** Source name of a row; older rows without one fall back to the URL's host. */
export const sourceNameOf = (row: LogRow): string => {
  if (row.source_name) return row.source_name;
  try {
    return new URL(row.source_url).hostname.replace(/^www\./, "");
  } catch {
    return row.source_url;
  }
};

// --- Duplicate check ------------------------------------------------------------------

export const companyKey = nameKey;

export type DuplicateCandidate = {
  postId: string;
  company: string;
  stage: string;
  announcedDate: string;
  isUpdate?: boolean;
  updateReason?: string;
};

export class DuplicateError extends Error {
  constructor(c: DuplicateCandidate, matches: LogRow[]) {
    super(
      `Duplicate: ${c.company} (${c.stage}) was already published within ${DUPLICATE_WINDOW_DAYS} days:\n` +
        matches.map((m) => `  - ${m.post_id} (announced ${m.announced_date}, ${m.amount} ${m.currency})`).join("\n") +
        `\nIf this is a genuine follow-up, set "isUpdate": true and an "updateReason" in the data file.`,
    );
    this.name = "DuplicateError";
  }
}

/** Log rows (rendered or published) for the same company + stage within 90 days (a re-render of the same post id doesn't count). */
export const findDuplicates = (rows: LogRow[], c: DuplicateCandidate): LogRow[] =>
  findLogDuplicates(rows, c, DUPLICATE_WINDOW_DAYS, (r) => companyKey(r.company) === companyKey(c.company) && r.stage === c.stage);

/** Throws DuplicateError unless the candidate is an update with a reason. Returns the matches. */
export const checkDuplicate = (rows: LogRow[], c: DuplicateCandidate): LogRow[] => {
  const matches = findDuplicates(rows, c);
  return assertNotDuplicate(matches, c, () => new DuplicateError(c, matches));
};
