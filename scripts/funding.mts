/**
 * FUNDING ALERT pipeline.
 *
 *   npm run funding:build -- data/funding/<file>.json   validate, duplicate check, write
 *                                                        content/<post-id>.json + out/<post-id>/caption.txt
 *   npm run funding:post  -- data/funding/<file>.json   build + render + caption.txt + funding log row
 *
 * Options: --crf=N (render quality), --log=<path> (funding log; default data/funding-log.csv,
 * samples always use out/funding-log.sample.csv).
 * The log row is written only after a successful render.
 */

import { resolve } from "node:path";
import { buildFundingAlert, postIdFor } from "../src/formats/funding-alert/build";
import { fundingLogRowFor } from "../src/formats/funding-alert/log";
import { validateFundingData } from "../src/formats/funding-alert/schema";
import { checkDuplicate, FUNDING_LOG, readLog, SAMPLE_FUNDING_LOG, upsertLogRow } from "../src/lib/fundingLog";
import { fail, failFromError, options, readJson, rel, ROOT, writeAndMaybeRender } from "./lib/cli.mjs";

const [command, file, ...rest] = process.argv.slice(2);
const { opt } = options(rest);

if (!["build", "post"].includes(command ?? "") || !file) {
  fail("Usage: npm run funding:build -- data/funding/<file>.json   (or funding:post)");
}

try {
  // 1. Validate the data file.
  const path = resolve(process.cwd(), file!);
  const data = validateFundingData(readJson(path, file), path);
  console.log(`✓ Data valid: ${data.company.name}, ${data.round.stage}${data.sample ? " (SAMPLE)" : ""}`);

  // 2. Duplicate check against the funding log (before building anything).
  const logPath = resolve(ROOT, data.sample ? SAMPLE_FUNDING_LOG : (opt("log") ?? FUNDING_LOG));
  const matches = checkDuplicate(readLog(logPath), {
    postId: postIdFor(data), // re-rendering the same post is not a duplicate
    company: data.company.name,
    stage: data.round.stage,
    announcedDate: data.round.announcedDate,
    isUpdate: data.isUpdate,
    updateReason: data.updateReason,
  });
  if (matches.length) console.log(`! Update of ${matches.map((m) => m.post_id).join(", ")}: ${data.updateReason}`);
  else console.log(`✓ No duplicate in ${rel(logPath)}`);

  // 3. Build, 4. render (post only), 5. log after a successful render.
  const built = buildFundingAlert(data);
  await writeAndMaybeRender(built, {
    render: command === "post",
    crf: Number(opt("crf") ?? 18),
    buildHint: `npm run funding:post -- ${file}`,
  });
  if (command === "post") {
    const how = upsertLogRow(logPath, fundingLogRowFor(data, built));
    console.log(`✓ Funding log: row ${how} in ${rel(logPath)}`);
  }
} catch (e) {
  failFromError(e);
}
