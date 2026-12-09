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

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { buildFundingAlert, postIdFor, type BuiltFundingAlert, type FundingInput } from "../src/formats/funding-alert/build";
import { validateFundingData } from "../src/formats/funding-alert/schema";
import { checkDuplicate, FUNDING_LOG, readLog, SAMPLE_FUNDING_LOG, upsertLogRow, type LogRow } from "../src/lib/fundingLog";
import { renderPost } from "./lib/render-post.mjs";

const ROOT = join(import.meta.dirname, "..");
const [command, file, ...rest] = process.argv.slice(2);
const opt = (name: string) => rest.find((a) => a.startsWith(`--${name}=`))?.split("=")[1];

const fail = (message: string): never => {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
};

if (!["build", "post"].includes(command ?? "") || !file) {
  fail("Usage: npm run funding:build -- data/funding/<file>.json   (or funding:post)");
}

const rel = (p: string) => relative(process.cwd(), p);

const load = (): FundingInput => {
  const path = resolve(process.cwd(), file!);
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    return fail(err.code === "ENOENT" ? `File not found: ${file}` : `${file} is not valid JSON: ${err.message}`);
  }
  return validateFundingData(raw, path);
};

const primarySource = (d: FundingInput) => d.sources.find((s) => s.type === "official") ?? d.sources[0];

const logRowFor = (d: FundingInput, built: BuiltFundingAlert): LogRow => ({
  date: built.postDate,
  announced_date: d.round.announcedDate,
  company: d.company.name,
  stage: d.round.stage,
  amount: String(d.round.amount),
  currency: d.round.currency,
  lead_investors: d.round.leadInvestors.join("; "),
  region: d.tags.region,
  sectors: d.tags.sector.join("; "),
  source_url: primarySource(d).url,
  source_name: primarySource(d).name,
  post_id: built.postId,
  status: "rendered",
  published_date: "",
});

try {
  // 1. Validate the data file.
  const data = load();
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

  // 3. Build carousel JSON + caption.
  const built = buildFundingAlert(data);
  const contentPath = join(ROOT, "content", `${built.postId}.json`);
  writeFileSync(contentPath, `${JSON.stringify(built.post, null, 2)}\n`);
  const outDir = join(ROOT, "out", built.postId);
  mkdirSync(outDir, { recursive: true });
  const captionPath = join(outDir, "caption.txt");
  writeFileSync(captionPath, built.caption.text);
  console.log(`✓ Built ${built.post.slides.length} slides: ${built.post.slides.map((s) => s.template).join(" → ")}`);
  console.log(`  ${rel(contentPath)}`);
  console.log(`  ${rel(captionPath)} (${built.caption.words} words, ${built.caption.hashtags.length} hashtags)`);

  if (command === "post") {
    // 4. Render, then 5. log (only after a successful render).
    await renderPost({ post: built.post, crf: Number(opt("crf") ?? 18), label: rel(contentPath) });
    writeFileSync(captionPath, built.caption.text);
    const how = upsertLogRow(logPath, logRowFor(data, built));
    console.log(`\n✓ Done → ${rel(outDir)}/ (slides, cover.png, contact-sheet.png, caption.txt)`);
    console.log(`✓ Funding log: row ${how} in ${rel(logPath)}`);
  } else {
    console.log(`\nNot rendered. To render and log: npm run funding:post -- ${file}`);
  }
} catch (e) {
  const err = e as Error;
  const known = ["PostValidationError", "DuplicateError", "CaptionLengthError", "CopyGuardError", "DataRuleError"];
  fail(known.includes(err.name) || err.message.startsWith("Invalid ") ? err.message : String(err.stack ?? err));
}

