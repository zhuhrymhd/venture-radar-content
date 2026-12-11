/**
 * Shared inputs for the formats built from our logs (MARKET SIGNAL, INVESTOR WATCH):
 * which funding log / fund log / FX folder / alias file to read (real or sample),
 * and the check that the funding log has the analysis columns.
 */

import { existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { validateFxFile } from "../../src/formats/week-in-vc/fx";
import { readCsvHeader } from "../../src/lib/csvLog";
import { ANALYSIS_COLUMNS, FUNDING_LOG, readLog } from "../../src/lib/fundingLog";
import { FUND_LOG } from "../../src/lib/fundLog";
import { INVESTOR_ALIASES, parseAliases } from "../../src/lib/investors";
import { fail, readJson, rel, ROOT } from "./cli.mjs";

/** Sample fixtures: fictional logs, FX file and aliases, never the real ones. */
export const SAMPLE_ANALYSIS_DIR = "data/samples/analysis";

export const analysisPaths = (sample: boolean, opt: (name: string) => string | undefined) => {
  const dir = sample ? join(ROOT, SAMPLE_ANALYSIS_DIR) : null;
  return {
    fundingLog: resolve(ROOT, opt("log") ?? (dir ? join(dir, "funding-log.csv") : FUNDING_LOG)),
    fundLog: resolve(ROOT, opt("fund-log") ?? (dir ? join(dir, "fund-log.csv") : FUND_LOG)),
    fxDir: dir ? join(dir, "fx") : join(ROOT, "data/fx"),
    aliases: resolve(ROOT, opt("aliases") ?? (dir ? join(dir, "investor-aliases.json") : INVESTOR_ALIASES)),
  };
};

/** Reads the funding log; fails when it predates the investors / one_liner columns. */
export const readAnalysisLog = (path: string) => {
  const header = readCsvHeader(path);
  const missing = ANALYSIS_COLUMNS.filter((c) => !header.includes(c));
  if (header.length && missing.length) {
    fail(`${rel(path)} has no ${missing.join(" / ")} column(s). Run npm run log:backfill first (fills them from the funding alert data files).`);
  }
  return readLog(path);
};

export const readAliases = (path: string, sample: boolean) => {
  if (!existsSync(path)) fail(`No investor alias file at ${rel(path)}.`);
  const raw = readJson(path) as { sample?: boolean };
  if (Boolean(raw.sample) !== sample) fail(`${rel(path)}: "sample" must be ${sample}.`);
  return parseAliases(raw, rel(path));
};

/** The latest FX file dated inside from…to (or --fx), validated for the given currencies. Null when none is needed or found. */
export const findFx = (o: { fxDir: string; explicit?: string; from: string; to: string; currencies: string[]; sample: boolean; periodName: string }) => {
  let path = o.explicit ? resolve(process.cwd(), o.explicit) : null;
  if (!path && existsSync(o.fxDir)) {
    const c = readdirSync(o.fxDir)
      .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f) && f.slice(0, 10) >= o.from && f.slice(0, 10) <= o.to)
      .sort();
    if (c.length) path = join(o.fxDir, c.at(-1)!);
  }
  if (!path || o.currencies.length < 2) return null;
  const res = validateFxFile(readJson(path), { fileName: path, monday: o.from, sunday: o.to, currencies: o.currencies, periodName: o.periodName });
  if (Boolean(res.file.sample) !== o.sample) fail(o.sample ? `${rel(path)} is not a sample FX file.` : `${rel(path)} is a sample FX file; real posts need official rates.`);
  console.log(`✓ FX: ${res.fx.source}, ${res.fx.rateDate} (${rel(path)})`);
  return { fx: res.fx, url: res.file.source.url };
};
