/**
 * Post log maintenance (funding log and deal log).
 *
 *   npm run log:published -- <post-id> [--date=YYYY-MM-DD] [--log=<path>]
 *
 * Marks a funding alert or deal post as published after it has been posted on
 * Instagram (status rendered → published, published_date = --date or today).
 * Deal posts (post id contains "-deal-watch-") use the deal log; post ids
 * starting with "sample-" use the matching sample log.
 */

import { join, relative } from "node:path";
import { DEAL_LOG, markDealPublished, SAMPLE_DEAL_LOG } from "../src/lib/dealLog";
import { FUNDING_LOG, markPublished, SAMPLE_FUNDING_LOG } from "../src/lib/fundingLog";

const ROOT = join(import.meta.dirname, "..");
const [command, postId, ...rest] = process.argv.slice(2);
const opt = (name: string) => rest.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

if (command !== "published" || !postId) {
  console.error("\n✗ Usage: npm run log:published -- <post-id> [--date=YYYY-MM-DD]\n");
  process.exit(1);
}

const isDeal = postId.includes("-deal-watch-") || postId.startsWith("sample-deal-watch-");
const isSample = postId.startsWith("sample-");
const defaultLog = isDeal ? (isSample ? SAMPLE_DEAL_LOG : DEAL_LOG) : isSample ? SAMPLE_FUNDING_LOG : FUNDING_LOG;
const logPath = join(ROOT, opt("log") ?? defaultLog);
try {
  const row = (isDeal ? markDealPublished : markPublished)(logPath, postId, opt("date") ?? today());
  console.log(`✓ ${row.post_id} marked published on ${row.published_date} in ${relative(process.cwd(), logPath)}`);
} catch (e) {
  console.error(`\n✗ ${(e as Error).message}\n`);
  process.exit(1);
}
