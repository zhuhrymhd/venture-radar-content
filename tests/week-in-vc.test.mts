/**
 * THE WEEK IN VC tests: <3 rounds fails, missing FX fails, mixed-currency
 * ranking order, week window, computed figures, FX file validation.
 * Reads the sample fixtures only; never touches data/funding-log.csv.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildWeekInVc, rowsInWeek, weekOf } from "../src/formats/week-in-vc/build";
import { validateFxFile } from "../src/formats/week-in-vc/fx";
import { readLog, type LogRow } from "../src/lib/fundingLog";

const DIR = "data/samples/week-in-vc";
const MONDAY = "2026-11-30";
const rows = () => readLog(`${DIR}/funding-log.csv`);
const fxRaw = () => JSON.parse(readFileSync(`${DIR}/fx/2026-12-04.json`, "utf8"));
const fxFor = (r: LogRow[]) =>
  validateFxFile(fxRaw(), {
    fileName: `${DIR}/fx/2026-12-04.json`,
    monday: MONDAY,
    sunday: "2026-12-06",
    currencies: [...new Set(r.map((x) => x.currency))],
  });

test("week window: Monday required, rows filtered Mon–Sun by announced date", () => {
  assert.throws(() => weekOf("2026-12-01"), /not a Monday/);
  const inWeek = rowsInWeek(rows(), MONDAY);
  assert.equal(inWeek.length, 6);
  assert.ok(!inWeek.some((r) => r.company === "Outside Week Co"));
});

test("fewer than 3 rounds fails clearly", () => {
  const two = rowsInWeek(rows(), MONDAY).filter((r) => r.currency === "USD");
  assert.equal(two.length, 2);
  assert.throws(() => buildWeekInVc({ monday: MONDAY, rows: two, sample: true }), /Only 2 round\(s\).*at least 3/);
});

test("mixed currencies without FX fail", () => {
  assert.throws(() => buildWeekInVc({ monday: MONDAY, rows: rows(), sample: true }), /need an FX file/);
});

test("FX file must cover every currency and be dated inside the week", () => {
  const r = rowsInWeek(rows(), MONDAY);
  const raw = fxRaw();
  delete raw.rates.AED;
  assert.throws(
    () => validateFxFile(raw, { fileName: `${DIR}/fx/2026-12-04.json`, monday: MONDAY, sunday: "2026-12-06", currencies: ["USD", "AED"] }),
    /missing rate\(s\) for AED/,
  );
  assert.throws(
    () => validateFxFile(fxRaw(), { fileName: "data/fx/2026-12-04.json", monday: "2026-12-07", sunday: "2026-12-13", currencies: ["EUR"] }),
    /outside the week/,
  );
  assert.throws(() => validateFxFile({ ...fxRaw(), base: "EUR" }, { fileName: "x/2026-12-04.json", monday: MONDAY, sunday: "2026-12-06", currencies: [] }), /base must be "USD"/);
  assert.ok(fxFor(r).fx.rates.EUR);
});

test("ranking orders mixed currencies by USD value, shows original amounts", () => {
  const r = rowsInWeek(rows(), MONDAY);
  const { fx, file } = fxFor(r);
  const built = buildWeekInVc({ monday: MONDAY, rows: r, fx, fxSourceUrl: file.source.url, sample: true });
  const ranking = built.post.slides[1];
  assert.equal(ranking.template, "LightRanking");
  const items = (ranking.props as { items: { company: string; money: { currency: string } }[] }).items;
  // USD values: Corvid 85M, Halcyon 60M, Qasr AED 150M ≈ 40.8M, Lumora €28M ≈ 30.2M, Ferrovia £9.5M ≈ 12.1M, Tessel €4M.
  assert.deepEqual(
    items.map((i) => i.company),
    ["Corvid Security", "Halcyon Grid", "Qasr Pay", "Lumora Health", "Ferrovia Labs"],
  );
  assert.equal(items[2].money.currency, "AED"); // original currency kept on the slide
  // AED 150M (≈ $40.8M) ranks above €28M even though 28 < 150 is not the comparison made.
});

test("computed headline, approx. total, sector counts and caption sources", () => {
  const r = rowsInWeek(rows(), MONDAY);
  const { fx, file } = fxFor(r);
  const built = buildWeekInVc({ monday: MONDAY, rows: r, fx, fxSourceUrl: file.source.url, sample: true });
  const hero = built.post.slides[0].props as { headline: string; highlight: string };
  assert.equal(hero.headline, "This week: [[6 rounds]] worth approx. USD 232M");
  assert.equal(hero.highlight, "30 Nov – 6 Dec 2026");
  const sector = built.post.slides[2].props as { headline: string; body: string };
  assert.match(sector.headline, /\[\[AI\]\] led with 3 of 6 rounds/);
  assert.match(sector.body, /By region: Europe 3, North America 2, Middle East 1\./);
  assert.match(built.caption.text, /Sources: .*Qasr Pay press release.*; FX: Sample FX rates \(fictional\)/);
  assert.ok(built.caption.words >= 50 && built.caption.words <= 100);
  assert.ok(built.post.sources.some((s) => s.url === file.source.url), "FX source listed in post sources");
  assert.equal(built.postDate, "2026-12-07");
});

test("single currency needs no FX; analysis with typed figures fails", () => {
  const r = rowsInWeek(rows(), MONDAY).map((x) => ({ ...x, currency: "USD" }));
  const built = buildWeekInVc({
    monday: MONDAY,
    rows: r,
    sample: true,
    note: { analysis: { headline: "Security [[leads]]", body: "Buyers keep funding security tools that sell into regulated industries." } },
  });
  assert.match((built.post.slides[0].props as { headline: string }).headline, /worth \$\d/);
  assert.throws(
    () =>
      buildWeekInVc({
        monday: MONDAY,
        rows: r,
        sample: true,
        note: { analysis: { headline: "AI [[wins]]", body: "AI took 50% of all rounds this week." } },
      }),
    /hand-typed figure/,
  );
});
