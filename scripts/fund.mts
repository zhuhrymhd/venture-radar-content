/**
 * VC MOVEMENT pipeline.
 *
 *   npm run fund:build -- data/funds/<file>.json   validate, duplicate check, write
 *                                                   content/<post-id>.json + out/<post-id>/caption.txt
 *   npm run fund:post  -- data/funds/<file>.json   build + render + caption.txt + fund log row
 *
 * Options: --crf=N (render quality), --log=<path> (fund log; default data/fund-log.csv,
 * samples always use out/fund-log.sample.csv).
 * The log row is written only after a successful render.
 */

import { resolve } from "node:path";
import { SIZE_TYPES } from "../src/config/funds";
import { buildFund, postIdFor } from "../src/formats/vc-movement/build";
import { fundTitle } from "../src/formats/vc-movement/caption";
import { fundLogRowFor } from "../src/formats/vc-movement/log";
import { validateFundData } from "../src/formats/vc-movement/schema";
import { checkFundDuplicate, findFundHistory, FUND_LOG, readFundLog, SAMPLE_FUND_LOG, upsertFundLogRow } from "../src/lib/fundLog";
import { fail, failFromError, options, readJson, rel, ROOT, writeAndMaybeRender } from "./lib/cli.mjs";

const [command, file, ...rest] = process.argv.slice(2);
const { opt } = options(rest);

if (!["build", "post"].includes(command ?? "") || !file) {
  fail("Usage: npm run fund:build -- data/funds/<file>.json   (or fund:post)");
}

try {
  // 1. Validate the data file.
  const path = resolve(process.cwd(), file!);
  const data = validateFundData(readJson(path, file), path);
  console.log(
    `✓ Data valid: ${fundTitle(data)}, ${SIZE_TYPES[data.sizeType].label.toLowerCase()}${data.sample ? " (SAMPLE)" : ""}`,
  );

  // 2. Duplicate check against the fund log (before building anything).
  const logPath = resolve(ROOT, data.sample ? SAMPLE_FUND_LOG : (opt("log") ?? FUND_LOG));
  const rows = readFundLog(logPath);
  const candidate = {
    postId: postIdFor(data),
    firm: data.firm.name,
    fund: data.fund.name,
    sizeType: data.sizeType,
    announcedDate: data.announcedDate,
    isUpdate: data.isUpdate,
    updateReason: data.updateReason,
  };
  const matches = checkFundDuplicate(rows, candidate);
  if (matches.length) console.log(`! Update of ${matches.map((m) => m.post_id).join(", ")}: ${data.updateReason}`);
  else console.log(`✓ No duplicate in ${rel(logPath)}`);
  for (const h of findFundHistory(rows, candidate)) {
    console.log(`! Earlier post on this fund: ${h.post_id} (${h.size_type}). A size-type change is a valid update${data.isUpdate ? "" : '; consider "isUpdate": true with an "updateReason"'}.`);
  }

  // 3. Build, 4. render (post only), 5. log after a successful render.
  const built = buildFund(data);
  await writeAndMaybeRender(built, {
    render: command === "post",
    crf: Number(opt("crf") ?? 18),
    buildHint: `npm run fund:post -- ${file}`,
  });
  if (command === "post") {
    const how = upsertFundLogRow(logPath, fundLogRowFor(data, built));
    console.log(`✓ Fund log: row ${how} in ${rel(logPath)}`);
  }
} catch (e) {
  failFromError(e);
}
