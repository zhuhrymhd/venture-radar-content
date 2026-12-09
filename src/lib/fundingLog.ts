/**
 * Funding log: data/funding-log.csv, one row per PUBLISHED funding alert.
 * Used for the duplicate check now, and by THE WEEK IN VC later.
 * Node only (file access). Samples use a separate log (SAMPLE_FUNDING_LOG).
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { daysBetween } from "./dates";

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
  "region",
  "sectors",
  "source_url",
  "post_id",
] as const;

export type LogRow = Record<(typeof LOG_COLUMNS)[number], string>;

// --- CSV ---------------------------------------------------------------------------

const csvCell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export const parseCsv = (text: string): string[][] => {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") row.push(cell), (cell = "");
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell), rows.push(row), (row = []), (cell = "");
    } else cell += c;
  }
  if (cell || row.length) row.push(cell), rows.push(row);
  return rows.filter((r) => r.some((c) => c !== ""));
};

export const readLog = (path: string): LogRow[] => {
  if (!existsSync(path)) return [];
  const [header, ...rows] = parseCsv(readFileSync(path, "utf8"));
  if (!header) return [];
  const missing = LOG_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length) throw new Error(`${path}: missing column(s) ${missing.join(", ")}.`);
  return rows.map((r) => Object.fromEntries(LOG_COLUMNS.map((c) => [c, r[header.indexOf(c)] ?? ""])) as LogRow);
};

export const writeLog = (path: string, rows: LogRow[]) => {
  mkdirSync(dirname(path), { recursive: true });
  const lines = [LOG_COLUMNS.join(","), ...rows.map((r) => LOG_COLUMNS.map((c) => csvCell(r[c])).join(","))];
  writeFileSync(path, `${lines.join("\n")}\n`);
};

/** Appends the row, or replaces the row with the same post_id (a re-render of the same post). */
export const upsertLogRow = (path: string, row: LogRow): "appended" | "replaced" => {
  const rows = readLog(path);
  const i = rows.findIndex((r) => r.post_id === row.post_id);
  if (i >= 0) rows[i] = row;
  else rows.push(row);
  writeLog(path, rows);
  return i >= 0 ? "replaced" : "appended";
};

// --- Duplicate check ------------------------------------------------------------------

export const companyKey = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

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

/** Log rows for the same company + stage within 90 days (a re-render of the same post id doesn't count). */
export const findDuplicates = (rows: LogRow[], c: DuplicateCandidate): LogRow[] =>
  rows.filter(
    (r) =>
      r.post_id !== c.postId &&
      companyKey(r.company) === companyKey(c.company) &&
      r.stage === c.stage &&
      daysBetween(r.announced_date, c.announcedDate) <= DUPLICATE_WINDOW_DAYS,
  );

/** Throws DuplicateError unless the candidate is an update with a reason. Returns the matches. */
export const checkDuplicate = (rows: LogRow[], c: DuplicateCandidate): LogRow[] => {
  const matches = findDuplicates(rows, c);
  if (matches.length && !(c.isUpdate && c.updateReason)) throw new DuplicateError(c, matches);
  return matches;
};
