/**
 * Backfills the funding log's `investors` and `one_liner` columns from the funding
 * alert data files (the data file is the source of truth).
 *
 *   npm run log:backfill                     data/funding-log.csv ← data/funding/<date>-<slug>.json
 *   npm run log:backfill -- --check          report only, write nothing
 *   npm run log:backfill -- --log=<path> --data-dir=<dir>
 *
 * A row is matched by post id (<date>-funding-alert-<slug> ↔ <date>-<slug>.json).
 * Rows without a data file are reported (fill them by hand from the alert's sources).
 */

import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { FUNDING_LOG, readLog, writeLog } from "../src/lib/fundingLog";
import { fail, options, readJson, rel, ROOT } from "./lib/cli.mjs";

const { flag, opt } = options(process.argv.slice(2));
const logPath = resolve(ROOT, opt("log") ?? FUNDING_LOG);
const dataDir = resolve(ROOT, opt("data-dir") ?? "data/funding");
if (!existsSync(logPath)) fail(`No funding log at ${rel(logPath)}.`);

type Raw = { company?: { oneLiner?: string }; round?: { leadInvestors?: string[]; otherInvestors?: string[] } };
const byPostId = new Map<string, Raw>();
for (const f of readdirSync(dataDir).filter((f) => f.endsWith(".json"))) {
  const m = f.match(/^(\d{4}-\d{2}-\d{2})-(.+)\.json$/);
  if (m) byPostId.set(`${m[1]}-funding-alert-${m[2]}`, readJson(join(dataDir, f)) as Raw);
}

const rows = readLog(logPath);
let changed = 0;
const missing: string[] = [];
for (const row of rows) {
  const d = byPostId.get(row.post_id);
  if (!d?.round || !d.company) {
    if (!row.investors && !row.one_liner) missing.push(row.post_id);
    continue;
  }
  const investors = [...(d.round.leadInvestors ?? []), ...(d.round.otherInvestors ?? [])].join("; ");
  const oneLiner = d.company.oneLiner ?? "";
  if (row.investors !== investors || row.one_liner !== oneLiner) {
    changed++;
    console.log(`  ${row.post_id}: ${(investors.match(/;/g)?.length ?? (investors ? 0 : -1)) + 1} investor(s), oneLiner "${oneLiner}"`);
    row.investors = investors;
    row.one_liner = oneLiner;
  }
}
if (!flag("check") && changed) writeLog(logPath, rows);
console.log(`${flag("check") ? "Would update" : "✓ Updated"} ${changed} of ${rows.length} row(s) in ${rel(logPath)}.`);
if (missing.length) console.log(`! No data file for ${missing.length} row(s) (fill investors and one_liner by hand):\n${missing.map((m) => `  - ${m}`).join("\n")}`);
