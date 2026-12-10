/**
 * THE WEEK IN VC pipeline. Data comes only from the funding log (and the fund log for "New funds this week").
 *
 *   npm run week:build -- <monday>   rows announced Mon–Sun → content/<post-id>.json + caption.txt
 *   npm run week:post  -- <monday>   build + render
 *
 * Inputs (real):   data/funding-log.csv, data/fund-log.csv (optional), data/fx/<rate-date>.json (rate date inside the week),
 *                  optional data/week-in-vc/<monday>.json (analysis, sectorWatch).
 * Inputs (sample): --sample → data/samples/week-in-vc/{funding-log.csv, fund-log.csv, fx/, <monday>.json}.
 * Options: --fx=<path> (explicit FX file), --log=<path>, --fund-log=<path>, --crf=N.
 */

import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { buildWeekInVc, fundsInWeek, rowsInWeek, weekOf, WeekDataError } from "../src/formats/week-in-vc/build";
import { validateFxFile } from "../src/formats/week-in-vc/fx";
import { weekNoteSchema } from "../src/formats/week-in-vc/schema";
import { FUNDING_LOG, readLog } from "../src/lib/fundingLog";
import { FUND_LOG, readFundLog } from "../src/lib/fundLog";
import { fail, failFromError, options, readJson, rel, ROOT, writeAndMaybeRender } from "./lib/cli.mjs";

const [command, monday, ...rest] = process.argv.slice(2);
const { flag, opt } = options(rest);
if (!["build", "post"].includes(command ?? "") || !monday || monday.startsWith("--")) {
  fail("Usage: npm run week:build -- <monday YYYY-MM-DD> [--sample]   (or week:post)");
}

const sample = flag("sample");
const dir = sample ? join(ROOT, "data/samples/week-in-vc") : null;
const logPath = resolve(ROOT, opt("log") ?? (dir ? join(dir, "funding-log.csv") : FUNDING_LOG));
const fundLogPath = resolve(ROOT, opt("fund-log") ?? (dir ? join(dir, "fund-log.csv") : FUND_LOG));
const fxDir = dir ? join(dir, "fx") : join(ROOT, "data/fx");
const notePath = dir ? join(dir, `${monday}.json`) : join(ROOT, "data/week-in-vc", `${monday}.json`);

try {
  const { sunday } = weekOf(monday!);
  const rows = rowsInWeek(readLog(logPath), monday!);
  console.log(`✓ ${rows.length} round(s) in ${rel(logPath)} announced ${monday}…${sunday}${sample ? " (SAMPLE)" : ""}`);
  const funds = readFundLog(fundLogPath);
  const weekFunds = fundsInWeek(funds, monday!);
  console.log(
    weekFunds.length
      ? `✓ ${weekFunds.length} fund announcement(s) in ${rel(fundLogPath)}: "New funds this week" slide`
      : `✓ No fund announcements in ${rel(fundLogPath)} this week: no funds slide`,
  );

  // FX file: --fx, else the latest data/fx/<date>.json dated inside the week.
  const currencies = [...new Set(rows.map((r) => r.currency))];
  let fxPath = opt("fx") ? resolve(process.cwd(), opt("fx")!) : null;
  if (!fxPath && existsSync(fxDir)) {
    const candidates = readdirSync(fxDir)
      .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f) && f.slice(0, 10) >= monday! && f.slice(0, 10) <= sunday)
      .sort();
    if (candidates.length) fxPath = join(fxDir, candidates.at(-1)!);
  }
  let fx;
  let fxSourceUrl;
  if (fxPath) {
    const raw = readJson(fxPath);
    const res = validateFxFile(raw, { fileName: fxPath, monday: monday!, sunday, currencies });
    if (Boolean(res.file.sample) !== sample) {
      fail(sample ? `${rel(fxPath)} is not a sample FX file.` : `${rel(fxPath)} is a sample FX file; real posts need official rates.`);
    }
    fx = res.fx;
    fxSourceUrl = res.file.source.url;
    console.log(`✓ FX: ${res.fx.source}, ${res.fx.rateDate} (${rel(fxPath)})`);
  } else if (currencies.length > 1) {
    throw new WeekDataError(
      `No FX file for ${monday}…${sunday} in ${rel(fxDir)}/. Rounds use ${currencies.join(", ")}: add ` +
        `${rel(fxDir)}/<last business day>.json (base USD, official rates, e.g. ECB) before building.`,
    );
  }

  let note;
  if (existsSync(notePath)) {
    const r = weekNoteSchema.safeParse(readJson(notePath));
    if (!r.success) fail(`Invalid weekly note ${rel(notePath)}:\n${r.error.message}`);
    note = r.data!;
    if (Boolean(note.sample) !== sample) fail(`${rel(notePath)}: "sample" must be ${sample}.`);
    console.log(`✓ Weekly note: ${rel(notePath)}${note.analysis ? " (with analysis)" : ""}`);
  }

  const built = buildWeekInVc({ monday: monday!, rows, funds, fx, fxSourceUrl, note, sample });
  await writeAndMaybeRender(built, {
    render: command === "post",
    crf: Number(opt("crf") ?? 18),
    buildHint: `npm run week:post -- ${monday}${sample ? " --sample" : ""}`,
  });
} catch (e) {
  failFromError(e);
}
