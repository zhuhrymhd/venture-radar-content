/**
 * INVESTOR WATCH pipeline. Figures come only from the funding log (rounds covered by
 * Tech & Venture Radar) and the fund log; investor names go through the alias file.
 *
 *   npm run investors:build -- <period> [--focus=<region|sector>]   compute, write content/<post-id>.json + caption.txt
 *   npm run investors:post  -- <period> [--focus=<region|sector>]   build + render + investor watch log row
 *
 * <period>: a month (2026-11, the default kind) or a range (2026-10-01..2026-12-31, max 92 days).
 * Inputs (real):   data/funding-log.csv, data/fund-log.csv, data/investor-aliases.json,
 *                  optional note data/investor-watch/<period-id>[-<focus>].json (analysis, isUpdate).
 * Inputs (sample): --sample → data/samples/analysis/ (fictional logs, aliases, notes in investor-watch/).
 * Options: --date=YYYY-MM-DD (post date; default the day after the period), --log, --fund-log, --aliases,
 *          --watch-log=<path>, --crf=N.
 */

import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { buildInvestorWatch, computeWatch, watchAnalysisFacts, watchPostId } from "../src/formats/investor-watch/build";
import { noteId, parseFocus, parsePeriod, watchNoteSchema, WatchDataError } from "../src/formats/investor-watch/schema";
import { addDays } from "../src/lib/dates";
import { readFundLog } from "../src/lib/fundLog";
import { formatVariantReport, investorActivity, variantCandidates } from "../src/lib/investors";
import { checkWatchDuplicate, readWatchLog, SAMPLE_WATCH_LOG, upsertWatchLogRow, WATCH_LOG } from "../src/lib/investorWatchLog";
import { matchesFilter } from "../src/lib/roundFilter";
import { analysisPaths, readAliases, readAnalysisLog, SAMPLE_ANALYSIS_DIR } from "./lib/analysisInputs.mjs";
import { fail, failFromError, options, readJson, rel, ROOT, writeAndMaybeRender } from "./lib/cli.mjs";

const [command, periodArg, ...rest] = process.argv.slice(2);
const { flag, opt } = options(rest);
if (!["build", "post"].includes(command ?? "") || !periodArg || periodArg.startsWith("--")) {
  fail("Usage: npm run investors:build -- <YYYY-MM | from..to> [--focus=<region|sector>] [--sample]   (or investors:post)");
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

try {
  const sample = flag("sample");
  const period = parsePeriod(periodArg!);
  const focus = parseFocus(opt("focus"));
  const postDate = opt("date") ?? addDays(period.to, 1);
  if (!sample && period.to >= today()) {
    throw new WatchDataError(`${period.label} isn't over yet (ends ${period.to}, today ${today()}). Build the investor watch after the period ends.`);
  }
  console.log(`✓ Period ${period.label} (${period.from}…${period.to})${focus ? `, focus ${focus.label}` : ""}${sample ? " (SAMPLE)" : ""}`);

  // Optional note (analysis, isUpdate).
  const notePath = sample ? join(ROOT, SAMPLE_ANALYSIS_DIR, "investor-watch", `${noteId(period, focus)}.json`) : join(ROOT, "data/investor-watch", `${noteId(period, focus)}.json`);
  let note;
  if (existsSync(notePath)) {
    const r = watchNoteSchema.safeParse(readJson(notePath));
    if (!r.success) fail(`Invalid note ${rel(notePath)}:\n${r.error.message}`);
    note = r.data!;
    if (Boolean(note.sample) !== sample) fail(`${rel(notePath)}: "sample" must be ${sample}.`);
    console.log(`✓ Note: ${rel(notePath)}${note.analysis ? " (with analysis)" : ""}`);
  } else console.log(`  No note at ${rel(notePath)}: no Analysis slide`);

  // Duplicate check: one post per period + focus.
  const postId = watchPostId(period, focus, postDate, sample);
  const logPath = resolve(ROOT, sample ? SAMPLE_WATCH_LOG : (opt("watch-log") ?? WATCH_LOG));
  const matches = checkWatchDuplicate(readWatchLog(logPath), {
    postId,
    from: period.from,
    to: period.to,
    focus: focus?.id ?? "",
    isUpdate: note?.isUpdate,
    updateReason: note?.updateReason,
  });
  if (matches.length) console.log(`! Update of ${matches.map((m) => m.post_id).join(", ")}: ${note?.updateReason}`);
  else console.log(`✓ No investor watch for this period and focus in ${rel(logPath)}`);

  // Logs and aliases.
  const paths = analysisPaths(sample, opt);
  const rows = readAnalysisLog(paths.fundingLog);
  const funds = existsSync(paths.fundLog) ? readFundLog(paths.fundLog) : [];
  const aliases = readAliases(paths.aliases, sample);
  const inPeriod = rows.filter((r) => r.date <= postDate && r.announced_date >= period.from && r.announced_date <= period.to && (!focus || matchesFilter(r, focus.filter)));
  console.log(`✓ ${rel(paths.fundingLog)}: ${inPeriod.length} round(s) in the period; aliases from ${rel(paths.aliases)}`);
  const activity = investorActivity(inPeriod, aliases);
  for (const a of activity.slice(0, 10)) console.log(`  · ${a.name}: ${a.rounds.length} round(s), ${a.led} led, ${a.participated} participated`);
  // Variants are looked for across the whole log, so a spelling used in another month is caught too.
  const report = formatVariantReport(variantCandidates(investorActivity(rows, aliases).map((a) => a.name), aliases), rel(paths.aliases));
  if (report) console.log(report);

  // Facts for the analysis note: print them before the build, so a note that contradicts them can be fixed.
  try {
    const facts = watchAnalysisFacts(computeWatch({ rows, funds, period, focus, postDate, aliases }));
    console.log(`✓ Facts for the analysis (every claim about our data must match these):\n${facts.map((f) => `  · ${f}`).join("\n")}`);
  } catch {
    /* computeWatch's own error is reported by the build below */
  }
  const built = buildInvestorWatch({ period, focus, rows, funds, aliases, note, sample, postDate });
  await writeAndMaybeRender(built, {
    render: command === "post",
    crf: Number(opt("crf") ?? 18),
    buildHint: `npm run investors:post -- ${periodArg}${focus ? ` --focus=${focus.id}` : ""}${sample ? " --sample" : ""}`,
  });
  if (command === "post") {
    const how = upsertWatchLogRow(logPath, {
      date: built.postDate,
      period_from: period.from,
      period_to: period.to,
      focus: focus?.id ?? "",
      rounds: String(built.stats.rows.length),
      top_investors: built.stats.ranked.map((a) => a.name).join("; "),
      post_id: built.postId,
      status: "rendered",
      published_date: "",
    });
    console.log(`✓ Investor watch log: row ${how} in ${rel(logPath)}`);
  }
} catch (e) {
  failFromError(e);
}
