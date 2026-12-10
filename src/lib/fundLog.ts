/**
 * Fund log: data/fund-log.csv, one row per rendered VC MOVEMENT post (status
 * rendered → published). Separate from the funding and deal logs. Used for the
 * duplicate check and by THE WEEK IN VC ("New funds this week"). Node only.
 * Samples use SAMPLE_FUND_LOG (out/, git-ignored).
 */

import { assertNotDuplicate, createCsvLog, findLogDuplicates, nameKey, type LogStatus } from "./csvLog";

export const FUND_LOG = "data/fund-log.csv";
export const SAMPLE_FUND_LOG = "out/fund-log.sample.csv";
export const FUND_DUPLICATE_WINDOW_DAYS = 180;

export const FUND_LOG_COLUMNS = [
  "date",
  /** When this size type was announced: the duplicate window and THE WEEK IN VC use it. */
  "announced_date",
  "firm",
  /** vc | cvc | growth | pe | sovereign | family-office | accelerator */
  "firm_type",
  "fund",
  /** Empty when undisclosed. */
  "size",
  "currency",
  /** target | first-close | final-close | hard-cap | commitment */
  "size_type",
  "regions",
  "sectors",
  "source_name",
  "source_url",
  "post_id",
  /** rendered | published (the post) */
  "status",
  "published_date",
] as const;

export type FundLogRow = Record<(typeof FUND_LOG_COLUMNS)[number], string> & { status: LogStatus };

const log = createCsvLog(FUND_LOG_COLUMNS);
export const readFundLog = (path: string): FundLogRow[] => log.read(path);
export const writeFundLog = (path: string, rows: FundLogRow[]) => log.write(path, rows);
export const upsertFundLogRow = (path: string, row: FundLogRow) => log.upsert(path, row);
export const markFundPublished = (path: string, postId: string, date: string): FundLogRow => log.markPublished(path, postId, date);

export type FundDuplicateCandidate = {
  postId: string;
  firm: string;
  fund: string;
  sizeType: string;
  announcedDate: string;
  isUpdate?: boolean;
  updateReason?: string;
};

export class FundDuplicateError extends Error {
  constructor(c: FundDuplicateCandidate, matches: FundLogRow[]) {
    super(
      `Duplicate: ${c.firm}, ${c.fund} (${c.sizeType}) is already in the fund log within ${FUND_DUPLICATE_WINDOW_DAYS} days:\n` +
        matches.map((m) => `  - ${m.post_id} (announced ${m.announced_date}, ${m.size ? `${m.size} ${m.currency}` : "undisclosed"})`).join("\n") +
        `\nIf this is a genuine follow-up, set "isUpdate": true and an "updateReason" in the data file.`,
    );
    this.name = "FundDuplicateError";
  }
}

const sameFund = (r: FundLogRow, c: { firm: string; fund: string }) => nameKey(r.firm) === nameKey(c.firm) && nameKey(r.fund) === nameKey(c.fund);

/** Same firm + fund + size type within 180 days (a re-render of the same post id doesn't count). */
export const findFundDuplicates = (rows: FundLogRow[], c: FundDuplicateCandidate): FundLogRow[] =>
  findLogDuplicates(rows, c, FUND_DUPLICATE_WINDOW_DAYS, (r) => sameFund(r, c) && r.size_type === c.sizeType);

/** Earlier posts on the same fund with a different size type (e.g. first close before a final close): allowed, reported as context. */
export const findFundHistory = (rows: FundLogRow[], c: FundDuplicateCandidate): FundLogRow[] =>
  findLogDuplicates(rows, c, FUND_DUPLICATE_WINDOW_DAYS, (r) => sameFund(r, c) && r.size_type !== c.sizeType);

/** Throws FundDuplicateError unless the candidate is an update with a reason. Returns the matches. */
export const checkFundDuplicate = (rows: FundLogRow[], c: FundDuplicateCandidate): FundLogRow[] => {
  const matches = findFundDuplicates(rows, c);
  return assertNotDuplicate(matches, c, () => new FundDuplicateError(c, matches));
};
