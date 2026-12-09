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
  "source_name",
  "post_id",
  "status",
  "published_date",
] as const;

/** rendered = output made by funding:post; published = posted on Instagram (npm run log:published). */
export type LogStatus = "rendered" | "published";
export type LogRow = Record<(typeof LOG_COLUMNS)[number], string> & { status: LogStatus };

/** Columns added later; older logs without them read as status "rendered", no published date. */
const OPTIONAL_COLUMNS: Partial<Record<(typeof LOG_COLUMNS)[number], string>> = {
  status: "rendered",
  published_date: "",
  source_name: "",
};

/** Source name of a row; older rows without one fall back to the URL's host. */
export const sourceNameOf = (row: LogRow): string => {
  if (row.source_name) return row.source_name;
  try {
    return new URL(row.source_url).hostname.replace(/^www\./, "");
  } catch {
    return row.source_url;
  }
};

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
  const missing = LOG_COLUMNS.filter((c) => !header.includes(c) && !(c in OPTIONAL_COLUMNS));
  if (missing.length) throw new Error(`${path}: missing column(s) ${missing.join(", ")}.`);
  return rows.map((r, i) => {
    const row = Object.fromEntries(
      LOG_COLUMNS.map((c) => [c, header.includes(c) ? (r[header.indexOf(c)] ?? "") : (OPTIONAL_COLUMNS[c] ?? "")]),
    ) as LogRow;
    if (row.status !== "rendered" && row.status !== "published") {
      throw new Error(`${path}: row ${i + 2} has status "${row.status}" (expected rendered or published).`);
    }
    return row;
  });
};

export const writeLog = (path: string, rows: LogRow[]) => {
  mkdirSync(dirname(path), { recursive: true });
  const lines = [LOG_COLUMNS.join(","), ...rows.map((r) => LOG_COLUMNS.map((c) => csvCell(r[c])).join(","))];
  writeFileSync(path, `${lines.join("\n")}\n`);
};

/**
 * Appends the row, or replaces the row with the same post_id (a re-render of the
 * same post). A re-render keeps "published" status and date: rendering again
 * doesn't un-publish a post.
 */
export const upsertLogRow = (path: string, row: LogRow): "appended" | "replaced" => {
  const rows = readLog(path);
  const i = rows.findIndex((r) => r.post_id === row.post_id);
  if (i >= 0) {
    const prev = rows[i];
    rows[i] = prev.status === "published" ? { ...row, status: "published", published_date: prev.published_date } : row;
  } else rows.push(row);
  writeLog(path, rows);
  return i >= 0 ? "replaced" : "appended";
};

/** Marks a logged post as published on Instagram. */
export const markPublished = (path: string, postId: string, date: string): LogRow => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Published date must be YYYY-MM-DD, got "${date}".`);
  const rows = readLog(path);
  const row = rows.find((r) => r.post_id === postId);
  if (!row) {
    const known = rows.slice(-5).map((r) => r.post_id).join(", ") || "none";
    throw new Error(`No row with post_id "${postId}" in ${path}. Recent post ids: ${known}.`);
  }
  if (row.status === "published") {
    throw new Error(`"${postId}" is already marked published (${row.published_date}).`);
  }
  if (date < row.date) throw new Error(`Published date ${date} is before the post date ${row.date}.`);
  row.status = "published";
  row.published_date = date;
  writeLog(path, rows);
  return row;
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

/** Log rows (rendered or published) for the same company + stage within 90 days (a re-render of the same post id doesn't count). */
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
