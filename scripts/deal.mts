/**
 * DEAL WATCH pipeline.
 *
 *   npm run deal:build -- data/deals/<file>.json   validate, duplicate check, write
 *                                                   content/<post-id>.json + out/<post-id>/caption.txt
 *   npm run deal:post  -- data/deals/<file>.json   build + render + caption.txt + deal log row
 *
 * Options: --crf=N (render quality), --log=<path> (deal log; default data/deal-log.csv,
 * samples always use out/deal-log.sample.csv).
 * The log row is written only after a successful render.
 */

import { resolve } from "node:path";
import { buildDeal, postIdFor } from "../src/formats/deal-watch/build";
import { dealLogRowFor } from "../src/formats/deal-watch/log";
import { partiesOf, validateDealData } from "../src/formats/deal-watch/schema";
import { checkDealDuplicate, DEAL_LOG, readDealLog, SAMPLE_DEAL_LOG, upsertDealLogRow } from "../src/lib/dealLog";
import { fail, failFromError, options, readJson, rel, ROOT, writeAndMaybeRender } from "./lib/cli.mjs";

const [command, file, ...rest] = process.argv.slice(2);
const { opt } = options(rest);

if (!["build", "post"].includes(command ?? "") || !file) {
  fail("Usage: npm run deal:build -- data/deals/<file>.json   (or deal:post)");
}

try {
  // 1. Validate the data file.
  const path = resolve(process.cwd(), file!);
  const data = validateDealData(readJson(path, file), path);
  console.log(`✓ Data valid: ${partiesOf(data).join(" / ")}, ${data.dealType} (${data.status})${data.sample ? " (SAMPLE)" : ""}`);

  // 2. Duplicate check against the deal log (before building anything).
  const logPath = resolve(ROOT, data.sample ? SAMPLE_DEAL_LOG : (opt("log") ?? DEAL_LOG));
  const matches = checkDealDuplicate(readDealLog(logPath), {
    postId: postIdFor(data),
    dealType: data.dealType,
    parties: partiesOf(data),
    announcedDate: data.announcedDate,
    isUpdate: data.isUpdate,
    updateReason: data.updateReason,
  });
  if (matches.length) console.log(`! Update of ${matches.map((m) => m.post_id).join(", ")}: ${data.updateReason}`);
  else console.log(`✓ No duplicate in ${rel(logPath)}`);

  // 3. Build, 4. render (post only), 5. log after a successful render.
  const built = buildDeal(data);
  await writeAndMaybeRender(built, {
    render: command === "post",
    crf: Number(opt("crf") ?? 18),
    buildHint: `npm run deal:post -- ${file}`,
  });
  if (command === "post") {
    const how = upsertDealLogRow(logPath, dealLogRowFor(data, built));
    console.log(`✓ Deal log: row ${how} in ${rel(logPath)}`);
  }
} catch (e) {
  failFromError(e);
}
