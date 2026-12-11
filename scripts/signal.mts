/**
 * MARKET SIGNAL pipeline. Figures come only from the funding log (rounds covered by
 * Tech & Venture Radar), filtered by the theme in the data file.
 *
 *   npm run signal:build -- data/market-signal/<file>.json   validate, duplicate check, compute, write
 *                                                             content/<post-id>.json + out/<post-id>/caption.txt
 *   npm run signal:post  -- data/market-signal/<file>.json   build + render + market signal log row
 *
 * Inputs (real):   data/funding-log.csv, data/fx/<rate-date>.json (dated inside the window, only for mixed currencies).
 * Inputs (sample): sample-*.json files read data/samples/analysis/ (fictional log and FX file).
 * Options: --log=<path> (funding log), --fx=<path>, --signal-log=<path>, --crf=N.
 */

import { resolve } from "node:path";
import { buildMarketSignal, computeSignal, postDateOf, postIdFor, previousPeriod, signalAnalysisFacts } from "../src/formats/market-signal/build";
import { validateMarketSignalData } from "../src/formats/market-signal/schema";
import { formatDateRange } from "../src/lib/dates";
import { checkSignalDuplicate, readSignalLog, SAMPLE_SIGNAL_LOG, SIGNAL_LOG, upsertSignalLogRow } from "../src/lib/marketSignalLog";
import { describeFilter, matchesFilter } from "../src/lib/roundFilter";
import { analysisPaths, findFx, readAnalysisLog } from "./lib/analysisInputs.mjs";
import { fail, failFromError, options, readJson, rel, ROOT, writeAndMaybeRender } from "./lib/cli.mjs";

const [command, file, ...rest] = process.argv.slice(2);
const { opt } = options(rest);
if (!["build", "post"].includes(command ?? "") || !file) {
  fail("Usage: npm run signal:build -- data/market-signal/<file>.json   (or signal:post)");
}

try {
  // 1. Validate the data file.
  const path = resolve(process.cwd(), file!);
  const data = validateMarketSignalData(readJson(path, file), path);
  const sample = Boolean(data.sample);
  const postDate = postDateOf(data);
  console.log(`✓ Data valid: ${data.theme.title}, ${formatDateRange(data.window.from, data.window.to)}${sample ? " (SAMPLE)" : ""}`);
  console.log(`  Filter: ${describeFilter(data.filter)}`);

  // 2. Duplicate check against the market signal log.
  const logPath = resolve(ROOT, sample ? SAMPLE_SIGNAL_LOG : (opt("signal-log") ?? SIGNAL_LOG));
  const matches = checkSignalDuplicate(readSignalLog(logPath), {
    postId: postIdFor(data),
    themeSlug: data.theme.slug,
    postDate,
    isUpdate: data.isUpdate,
    updateReason: data.updateReason,
  });
  if (matches.length) console.log(`! Update of ${matches.map((m) => m.post_id).join(", ")}: ${data.updateReason}`);
  else console.log(`✓ No post on "${data.theme.slug}" in ${rel(logPath)} in the last 30 days`);

  // 3. Read the funding log (rows logged on or before the post date) and, for mixed currencies, the FX file.
  const paths = analysisPaths(sample, opt);
  const allRows = readAnalysisLog(paths.fundingLog);
  const rows = allRows.filter((r) => r.date <= postDate);
  const prev = previousPeriod(data.window.from, data.window.to);
  const inWindow = rows.filter((r) => r.announced_date >= data.window.from && r.announced_date <= data.window.to);
  const theme = inWindow.filter((r) => matchesFilter(r, data.filter));
  console.log(`✓ ${rel(paths.fundingLog)}: ${inWindow.length} round(s) in the window, ${theme.length} matching; comparison period ${formatDateRange(prev.from, prev.to)}`);
  for (const r of theme) console.log(`  · ${r.announced_date} ${r.company} (${r.stage}, ${r.amount} ${r.currency}) — ${r.one_liner}`);
  const fx = findFx({
    fxDir: paths.fxDir,
    explicit: opt("fx"),
    from: data.window.from,
    to: data.window.to,
    currencies: [...new Set(theme.map((r) => r.currency))],
    sample,
    periodName: "the window",
  });

  // Facts for the copy and analysis: printed before the build, so text that contradicts them can be fixed.
  try {
    const facts = signalAnalysisFacts(computeSignal(allRows, data, postDate, fx?.fx));
    console.log(`✓ Facts for the copy and analysis (every claim about our data must match these):\n${facts.map((f) => `  · ${f}`).join("\n")}`);
  } catch {
    /* computeSignal's own error is reported by the build below */
  }

  // 4. Build, 5. render (post only), 6. log after a successful render.
  const built = buildMarketSignal(data, allRows, { fx: fx?.fx, fxSourceUrl: fx?.url });
  await writeAndMaybeRender(built, { render: command === "post", crf: Number(opt("crf") ?? 18), buildHint: `npm run signal:post -- ${file}` });
  if (command === "post") {
    const how = upsertSignalLogRow(logPath, {
      date: built.postDate,
      theme_slug: data.theme.slug,
      window_from: data.window.from,
      window_to: data.window.to,
      rounds: String(built.stats.count),
      filter: describeFilter(data.filter),
      post_id: built.postId,
      status: "rendered",
      published_date: "",
    });
    console.log(`✓ Market signal log: row ${how} in ${rel(logPath)}`);
  }
} catch (e) {
  failFromError(e);
}
