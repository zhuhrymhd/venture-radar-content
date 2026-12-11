/**
 * Post log maintenance (funding, deal, fund, spotlight, tech pulse, market signal and investor watch logs).
 *
 *   npm run log:published -- <post-id> [--date=YYYY-MM-DD] [--log=<path>]
 *
 * Marks a funding alert, deal, fund, spotlight or tech pulse post as published after it has
 * been posted on Instagram (status rendered → published, published_date = --date
 * or today). The post id picks the log: "-deal-watch-" → deal log,
 * "-vc-movement-" → fund log, "-startup-spotlight-" → spotlight log,
 * "-tech-pulse-" → tech pulse log, "-market-signal-" → market signal log,
 * "-investor-watch-" → investor watch log, otherwise
 * the funding log; ids starting with "sample-" use the
 * matching sample log.
 */

import { join, relative, resolve } from "node:path";
import { DEAL_LOG, markDealPublished, SAMPLE_DEAL_LOG } from "../src/lib/dealLog";
import { FUND_LOG, markFundPublished, SAMPLE_FUND_LOG } from "../src/lib/fundLog";
import { FUNDING_LOG, markPublished, SAMPLE_FUNDING_LOG } from "../src/lib/fundingLog";
import { markSpotlightPublished, SAMPLE_SPOTLIGHT_LOG, SPOTLIGHT_LOG } from "../src/lib/spotlightLog";
import { markPulsePublished, PULSE_LOG, SAMPLE_PULSE_LOG } from "../src/lib/techPulseLog";
import { markSignalPublished, SAMPLE_SIGNAL_LOG, SIGNAL_LOG } from "../src/lib/marketSignalLog";
import { markWatchPublished, SAMPLE_WATCH_LOG, WATCH_LOG } from "../src/lib/investorWatchLog";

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

/** Format id in the post id → its log. Funding alerts are the default. */
const LOGS = [
  { format: "deal-watch", log: DEAL_LOG, sample: SAMPLE_DEAL_LOG, mark: markDealPublished },
  { format: "vc-movement", log: FUND_LOG, sample: SAMPLE_FUND_LOG, mark: markFundPublished },
  { format: "startup-spotlight", log: SPOTLIGHT_LOG, sample: SAMPLE_SPOTLIGHT_LOG, mark: markSpotlightPublished },
  { format: "tech-pulse", log: PULSE_LOG, sample: SAMPLE_PULSE_LOG, mark: markPulsePublished },
  { format: "market-signal", log: SIGNAL_LOG, sample: SAMPLE_SIGNAL_LOG, mark: markSignalPublished },
  { format: "investor-watch", log: WATCH_LOG, sample: SAMPLE_WATCH_LOG, mark: markWatchPublished },
];
const funding = { format: "funding-alert", log: FUNDING_LOG, sample: SAMPLE_FUNDING_LOG, mark: markPublished };

const isSample = postId.startsWith("sample-");
const target = LOGS.find((l) => postId.includes(`-${l.format}-`) || postId.startsWith(`sample-${l.format}-`)) ?? funding;
const logPath = resolve(ROOT, opt("log") ?? (isSample ? target.sample : target.log));
try {
  const row = target.mark(logPath, postId, opt("date") ?? today());
  console.log(`✓ ${row.post_id} marked published on ${row.published_date} in ${relative(process.cwd(), logPath)}`);
} catch (e) {
  console.error(`\n✗ ${(e as Error).message}\n`);
  process.exit(1);
}
