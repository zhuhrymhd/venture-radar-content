/**
 * EVENT RADAR pipeline.
 *
 *   npm run events:build -- data/events/<YYYY-MM-DD>-radar.json   validate → content/<post-id>.json + caption.txt
 *   npm run events:post  -- data/events/<YYYY-MM-DD>-radar.json   build + render
 *
 * Sample: data/events/sample-radar.json ("sample": true, "postDate").  Option: --crf=N.
 */

import { resolve } from "node:path";
import { buildEventRadar } from "../src/formats/event-radar/build";
import { validateRadarData } from "../src/formats/event-radar/schema";
import { fail, failFromError, options, readJson, writeAndMaybeRender } from "./lib/cli.mjs";

const [command, file, ...rest] = process.argv.slice(2);
const { opt } = options(rest);
if (!["build", "post"].includes(command ?? "") || !file) {
  fail("Usage: npm run events:build -- data/events/<YYYY-MM-DD>-radar.json   (or events:post)");
}

try {
  const path = resolve(process.cwd(), file!);
  const data = validateRadarData(readJson(path, file), path);
  console.log(`✓ Data valid: ${data.events.length} events, post date ${data.postDate}${data.sample ? " (SAMPLE)" : ""}`);
  const built = buildEventRadar(data);
  await writeAndMaybeRender(built, {
    render: command === "post",
    crf: Number(opt("crf") ?? 18),
    buildHint: `npm run events:post -- ${file}`,
  });
} catch (e) {
  failFromError(e);
}
