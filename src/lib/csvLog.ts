/**
 * Generic post log (CSV): one row per rendered post, with status rendered →
 * published. Shared by the funding, deal, fund and spotlight logs. Node only.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { daysBetween } from "./dates";

/** rendered = output made by <format>:post; published = posted on Instagram (npm run log:published). */
export type LogStatus = "rendered" | "published";
type BaseRow = { date: string; post_id: string; status: LogStatus; published_date: string };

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

/** Header row of a CSV log (empty when the file doesn't exist). */
export const readCsvHeader = (path: string): string[] => (existsSync(path) ? (parseCsv(readFileSync(path, "utf8"))[0] ?? []) : []);

/** Names compared without case, accents or punctuation. */
export const nameKey = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");

export const createCsvLog = <C extends string>(
  columns: readonly C[],
  /** Columns added later: older logs without them read with these defaults. */
  optional: Partial<Record<C, string>> = {},
) => {
  type Row = Record<C, string> & BaseRow;

  const read = (path: string): Row[] => {
    if (!existsSync(path)) return [];
    const [header, ...rows] = parseCsv(readFileSync(path, "utf8"));
    if (!header) return [];
    const missing = columns.filter((c) => !header.includes(c) && !(c in optional));
    if (missing.length) throw new Error(`${path}: missing column(s) ${missing.join(", ")}.`);
    return rows.map((r, i) => {
      const row = Object.fromEntries(
        columns.map((c) => [c, header.includes(c) ? (r[header.indexOf(c)] ?? "") : (optional[c] ?? "")]),
      ) as Row;
      if (row.status !== "rendered" && row.status !== "published") {
        throw new Error(`${path}: row ${i + 2} has status "${row.status}" (expected rendered or published).`);
      }
      return row;
    });
  };

  const write = (path: string, rows: Row[]) => {
    mkdirSync(dirname(path), { recursive: true });
    const lines = [columns.join(","), ...rows.map((r) => columns.map((c) => csvCell(r[c])).join(","))];
    writeFileSync(path, `${lines.join("\n")}\n`);
  };

  /**
   * Appends the row, or replaces the row with the same post_id (a re-render of the
   * same post). A re-render keeps "published" status and date: rendering again
   * doesn't un-publish a post.
   */
  const upsert = (path: string, row: Row): "appended" | "replaced" => {
    const rows = read(path);
    const i = rows.findIndex((r) => r.post_id === row.post_id);
    if (i >= 0) {
      const prev = rows[i];
      rows[i] = prev.status === "published" ? { ...row, status: "published", published_date: prev.published_date } : row;
    } else rows.push(row);
    write(path, rows);
    return i >= 0 ? "replaced" : "appended";
  };

  /** Marks a logged post as published on Instagram. */
  const markPublished = (path: string, postId: string, date: string): Row => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Published date must be YYYY-MM-DD, got "${date}".`);
    const rows = read(path);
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
    write(path, rows);
    return row;
  };

  return { columns, read, write, upsert, markPublished };
};

/**
 * Shared duplicate rule: rows (rendered or published) that `same` matches,
 * announced within `windowDays` of the candidate. A re-render of the same post
 * id doesn't count. `dateOf` picks the row date to compare (default
 * announced_date; the spotlight log compares post dates).
 */
export const findLogDuplicates = <R extends { post_id: string }>(
  rows: readonly R[],
  c: { postId: string; announcedDate: string },
  windowDays: number,
  same: (row: R) => boolean,
  dateOf: (row: R) => string = (r) => (r as R & { announced_date: string }).announced_date,
): R[] =>
  rows.filter((r) => r.post_id !== c.postId && same(r) && daysBetween(dateOf(r), c.announcedDate) <= windowDays);

/** Throws `error()` when there are matches, unless the candidate is an update with a reason. Returns the matches. */
export const assertNotDuplicate = <R>(matches: R[], c: { isUpdate?: boolean; updateReason?: string }, error: () => Error): R[] => {
  if (matches.length && !(c.isUpdate && c.updateReason)) throw error();
  return matches;
};
