/**
 * STARTUP SPOTLIGHT pipeline.
 *
 *   npm run spotlight:build -- data/spotlights/<file>.json   validate, duplicate check, funding-alert
 *                                                             link check, write content/<post-id>.json
 *                                                             + out/<post-id>/caption.txt
 *   npm run spotlight:post  -- data/spotlights/<file>.json   build + render + caption.txt + spotlight log row
 *
 * Options: --crf=N (render quality), --log=<path> (spotlight log; default
 * data/spotlight-log.csv, samples always use out/spotlight-log.sample.csv),
 * --funding-log=<path> (for funding.lastRound.fundingAlert; default
 * data/funding-log.csv, samples data/samples/week-in-vc/funding-log.csv).
 * The log row is written only after a successful render.
 */

import { resolve } from "node:path";
import { HOOK_TYPES } from "../src/config/spotlight";
import { buildSpotlight, postIdFor } from "../src/formats/startup-spotlight/build";
import { checkFundingAlertLink, spotlightLogRowFor } from "../src/formats/startup-spotlight/log";
import { spotlightPostDate, validateSpotlightData } from "../src/formats/startup-spotlight/schema";
import { FUNDING_LOG, readLog } from "../src/lib/fundingLog";
import { checkSpotlightDuplicate, readSpotlightLog, SAMPLE_SPOTLIGHT_LOG, SPOTLIGHT_LOG, upsertSpotlightLogRow } from "../src/lib/spotlightLog";
import { fail, failFromError, options, readJson, rel, ROOT, writeAndMaybeRender } from "./lib/cli.mjs";

const SAMPLE_FUNDING_FIXTURE = "data/samples/week-in-vc/funding-log.csv";

const [command, file, ...rest] = process.argv.slice(2);
const { opt } = options(rest);

if (!["build", "post"].includes(command ?? "") || !file) {
  fail("Usage: npm run spotlight:build -- data/spotlights/<file>.json   (or spotlight:post)");
}

try {
  // 1. Validate the data file (incl. hook age, attribution, disclosure).
  const path = resolve(process.cwd(), file!);
  const data = validateSpotlightData(readJson(path, file), path);
  console.log(`✓ Data valid: ${data.company.name}, hook: ${HOOK_TYPES[data.hook.type].label.toLowerCase()} (${data.hook.date})${data.sample ? " (SAMPLE)" : ""}`);
  if (data.disclosure.relationship) console.log(`! Disclosure on the Outro and in the caption: ${data.disclosure.text}`);

  // 2. Duplicate check: the same company within 12 months.
  const logPath = resolve(ROOT, data.sample ? SAMPLE_SPOTLIGHT_LOG : (opt("log") ?? SPOTLIGHT_LOG));
  const matches = checkSpotlightDuplicate(readSpotlightLog(logPath), {
    postId: postIdFor(data),
    company: data.company.name,
    postDate: spotlightPostDate(data),
    isUpdate: data.isUpdate,
    updateReason: data.updateReason,
  });
  if (matches.length) console.log(`! Repeat spotlight of ${matches.map((m) => m.post_id).join(", ")}: ${data.updateReason}`);
  else console.log(`✓ No spotlight of ${data.company.name} in ${rel(logPath)} in the last 12 months`);

  // 3. The linked funding alert (if any) agrees with the round.
  const fundingLogPath = resolve(ROOT, opt("funding-log") ?? (data.sample ? SAMPLE_FUNDING_FIXTURE : FUNDING_LOG));
  const linked = checkFundingAlertLink(data, readLog(fundingLogPath), rel(fundingLogPath));
  if (linked) console.log(`✓ Round matches funding alert ${linked.post_id}`);

  // 4. Build, 5. render (post only), 6. log after a successful render.
  const built = buildSpotlight(data);
  await writeAndMaybeRender(built, {
    render: command === "post",
    crf: Number(opt("crf") ?? 18),
    buildHint: `npm run spotlight:post -- ${file}`,
  });
  if (command === "post") {
    const how = upsertSpotlightLogRow(logPath, spotlightLogRowFor(data, built));
    console.log(`✓ Spotlight log: row ${how} in ${rel(logPath)}`);
  }
} catch (e) {
  failFromError(e);
}
