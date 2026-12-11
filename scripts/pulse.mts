/**
 * TECH PULSE pipeline.
 *
 *   npm run pulse:build -- data/tech-pulse/<file>.json   validate, duplicate check, write
 *                                                         content/<post-id>.json + out/<post-id>/caption.txt
 *   npm run pulse:post  -- data/tech-pulse/<file>.json   build + render + caption.txt + tech pulse log row
 *
 * Options: --crf=N (render quality), --log=<path> (tech pulse log; default
 * data/tech-pulse-log.csv, samples always use out/tech-pulse-log.sample.csv).
 * The log row is written only after a successful render.
 */

import { resolve } from "node:path";
import { DEVELOPMENT_TYPES, PRIORITY_SECTORS, STATUSES } from "../src/config/techPulse";
import { buildTechPulse, postIdFor } from "../src/formats/tech-pulse/build";
import { pulseLogRowFor } from "../src/formats/tech-pulse/log";
import { pulsePostDate, validateTechPulseData } from "../src/formats/tech-pulse/schema";
import { checkPulseDuplicate, PULSE_LOG, readPulseLog, SAMPLE_PULSE_LOG, upsertPulseLogRow } from "../src/lib/techPulseLog";
import { fail, failFromError, options, readJson, rel, ROOT, writeAndMaybeRender } from "./lib/cli.mjs";

const [command, file, ...rest] = process.argv.slice(2);
const { opt } = options(rest);

if (!["build", "post"].includes(command ?? "") || !file) {
  fail("Usage: npm run pulse:build -- data/tech-pulse/<file>.json   (or pulse:post)");
}

try {
  // 1. Validate the data file.
  const path = resolve(process.cwd(), file!);
  const data = validateTechPulseData(readJson(path, file), path);
  const dev = data.development;
  console.log(
    `✓ Data valid: ${data.topic.title}, ${DEVELOPMENT_TYPES[dev.type].label.toLowerCase()}${dev.status ? ` (${STATUSES[dev.status].label.toLowerCase()})` : ""}, ${dev.date}${data.sample ? " (SAMPLE)" : ""}`,
  );
  if (!PRIORITY_SECTORS.includes(data.topic.sectors[0])) {
    console.log(`! Primary sector "${data.topic.sectors[0]}" is not one of the brief's priority sectors. Fine if the development clearly matters to tech investors.`);
  }

  // 2. Duplicate check against the tech pulse log (before building anything).
  const logPath = resolve(ROOT, data.sample ? SAMPLE_PULSE_LOG : (opt("log") ?? PULSE_LOG));
  const matches = checkPulseDuplicate(readPulseLog(logPath), {
    postId: postIdFor(data),
    topicSlug: data.topic.slug,
    postDate: pulsePostDate(data),
    isUpdate: data.isUpdate,
    updateReason: data.updateReason,
  });
  if (matches.length) console.log(`! Update of ${matches.map((m) => m.post_id).join(", ")}: ${data.updateReason}`);
  else console.log(`✓ No post on "${data.topic.slug}" in ${rel(logPath)} in the last 30 days`);

  // 3. Build, 4. render (post only), 5. log after a successful render.
  const built = buildTechPulse(data);
  await writeAndMaybeRender(built, {
    render: command === "post",
    crf: Number(opt("crf") ?? 18),
    buildHint: `npm run pulse:post -- ${file}`,
  });
  if (command === "post") {
    const how = upsertPulseLogRow(logPath, pulseLogRowFor(data, built));
    console.log(`✓ Tech pulse log: row ${how} in ${rel(logPath)}`);
  }
} catch (e) {
  failFromError(e);
}
