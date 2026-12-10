/**
 * Deal log: data/deal-log.csv, one row per rendered DEAL WATCH post (status
 * rendered → published). Separate from the funding log. Node only.
 * Samples use SAMPLE_DEAL_LOG (out/, git-ignored).
 */

import { createCsvLog, nameKey, type LogStatus } from "./csvLog";
import { daysBetween } from "./dates";

export const DEAL_LOG = "data/deal-log.csv";
export const SAMPLE_DEAL_LOG = "out/deal-log.sample.csv";
export const DEAL_DUPLICATE_WINDOW_DAYS = 180;

export const DEAL_LOG_COLUMNS = [
  "date",
  "announced_date",
  "deal_type",
  /** Principal parties, "; "-separated, in role order (acquirer; target / company / company; sellers; buyers). */
  "parties",
  "value",
  "currency",
  /** dealValue | amountRaised | valuation | undisclosed */
  "figure_type",
  /** announced | pending-approval | completed | listed | withdrawn */
  "deal_status",
  "regions",
  "sectors",
  "source_name",
  "source_url",
  "post_id",
  /** rendered | published (the post, not the deal) */
  "status",
  "published_date",
] as const;

export type DealLogRow = Record<(typeof DEAL_LOG_COLUMNS)[number], string> & { status: LogStatus };

const log = createCsvLog(DEAL_LOG_COLUMNS);
export const readDealLog = (path: string): DealLogRow[] => log.read(path);
export const writeDealLog = (path: string, rows: DealLogRow[]) => log.write(path, rows);
export const upsertDealLogRow = (path: string, row: DealLogRow) => log.upsert(path, row);
export const markDealPublished = (path: string, postId: string, date: string): DealLogRow => log.markPublished(path, postId, date);

/** Same set of parties, regardless of order, case and punctuation. */
export const partiesKey = (parties: readonly string[]) => [...new Set(parties.map(nameKey))].sort().join("|");
const splitParties = (s: string) => s.split(";").map((p) => p.trim()).filter(Boolean);

export type DealDuplicateCandidate = {
  postId: string;
  dealType: string;
  parties: readonly string[];
  announcedDate: string;
  isUpdate?: boolean;
  updateReason?: string;
};

export class DealDuplicateError extends Error {
  constructor(c: DealDuplicateCandidate, matches: DealLogRow[]) {
    super(
      `Duplicate: ${c.parties.join(" / ")} (${c.dealType}) is already in the deal log within ${DEAL_DUPLICATE_WINDOW_DAYS} days:\n` +
        matches.map((m) => `  - ${m.post_id} (announced ${m.announced_date}, status ${m.deal_status})`).join("\n") +
        `\nIf this is a genuine follow-up (e.g. announced → completed), set "isUpdate": true and an "updateReason" in the data file.`,
    );
    this.name = "DealDuplicateError";
  }
}

/** Rows (rendered or published) with the same parties + deal type within 180 days; a re-render of the same post id doesn't count. */
export const findDealDuplicates = (rows: DealLogRow[], c: DealDuplicateCandidate): DealLogRow[] => {
  const key = partiesKey(c.parties);
  return rows.filter(
    (r) =>
      r.post_id !== c.postId &&
      r.deal_type === c.dealType &&
      partiesKey(splitParties(r.parties)) === key &&
      daysBetween(r.announced_date, c.announcedDate) <= DEAL_DUPLICATE_WINDOW_DAYS,
  );
};

/** Throws DealDuplicateError unless the candidate is an update with a reason. Returns the matches. */
export const checkDealDuplicate = (rows: DealLogRow[], c: DealDuplicateCandidate): DealLogRow[] => {
  const matches = findDealDuplicates(rows, c);
  if (matches.length && !(c.isUpdate && c.updateReason)) throw new DealDuplicateError(c, matches);
  return matches;
};
