/**
 * Funding log maintenance.
 *
 *   npm run log:published -- <post-id> [--date=YYYY-MM-DD] [--log=<path>]
 *
 * Marks a funding alert as published after it has been posted on Instagram
 * (status rendered → published, published_date = --date or today).
 * Post ids starting with "sample-" use the sample log.
 */

import { join, relative } from "node:path";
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

const logPath = join(ROOT, opt("log") ?? (postId.startsWith("sample-") ? SAMPLE_FUNDING_LOG : FUNDING_LOG));
try {
  const row = markPublished(logPath, postId, opt("date") ?? today());
  console.log(`✓ ${row.post_id} marked published on ${row.published_date} in ${relative(process.cwd(), logPath)}`);
} catch (e) {
  console.error(`\n✗ ${(e as Error).message}\n`);
  process.exit(1);
}
