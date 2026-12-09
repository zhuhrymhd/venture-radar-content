/**
 * THE WEEK IN VC tests: <3 rounds fails, missing FX fails, mixed-currency
 * ranking order, week window, computed figures, FX file validation.
 * Reads the sample fixtures only; never touches data/funding-log.csv.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SECTORS } from "../src/config/sectors";
import { buildWeekInVc, primarySector, rowsInWeek, sectorLabel, weekOf } from "../src/formats/week-in-vc/build";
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
  assert.equal(hero.headline, "This week: [[6 rounds]] totalling approx. USD 232M");
  assert.equal(hero.highlight, "30 Nov – 6 Dec 2026");
  const sector = built.post.slides[2].props as { headline: string; body: string };
  assert.equal(sector.headline, "[[AI]] led with 2 of 6 rounds");
  assert.equal(sector.body, "By primary sector: AI 2; 4 other sectors with 1 round each. By region: Europe 3, North America 2, Middle East 1.");
  assert.doesNotMatch(built.caption.text, /\bworth\b/);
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
  assert.match((built.post.slides[0].props as { headline: string }).headline, /totalling \$\d/);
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

const builtSample = () => {
  const r = rowsInWeek(rows(), MONDAY);
  const { fx, file } = fxFor(r);
  return { r, built: buildWeekInVc({ monday: MONDAY, rows: r, fx, fxSourceUrl: file.source.url, sample: true }) };
};

test("every Sector watch count can be checked against the ranking rows and the caption", () => {
  const { built } = builtSample();
  const ranking = built.post.slides[1].props as { items: { company: string; descriptor: string }[] };
  const sector = built.post.slides[2].props as { headline: string; body: string };
  // Sector per visible round: ranking descriptor "Stage · Sector · Region" + caption "Also tracked: Name (amount, Sector, Region)".
  const visible = ranking.items.map((i) => {
    const [, sec, region] = i.descriptor.split(" · ");
    return { company: i.company, sector: sec, region };
  });
  const also = built.caption.text.match(/Also tracked: (.*?)\.\n?/)?.[1] ?? "";
  for (const m of also.matchAll(/([^,(]+?) \([^,]+, ([^,]+), ([^)]+)\)/g)) {
    visible.push({ company: m[1].replace(/^(and )/, "").trim(), sector: m[2], region: m[3] });
  }
  assert.equal(visible.length, 6, "all rounds of the week are visible on slide 2 or in the caption");
  const count = (key: "sector" | "region", v: string) => visible.filter((x) => x[key] === v).length;
  // Headline: "[[AI]] led with 2 of 6 rounds"
  const [, top, n, total] = sector.headline.match(/\[\[(.+)\]\] led with (\d+) of (\d+) rounds/)!;
  assert.equal(count("sector", top), Number(n));
  assert.equal(visible.length, Number(total));
  // Body: "By primary sector: AI 2; 4 other sectors with 1 round each. By region: Europe 3, …"
  assert.equal(count("sector", "AI"), 2);
  const others = new Set(visible.filter((x) => x.sector !== "AI").map((x) => x.sector));
  assert.equal(others.size, 4);
  for (const s of others) assert.equal(count("sector", s), 1);
  for (const [, region, c] of sector.body.matchAll(/(Europe|North America|Middle East) (\d+)/g)) {
    assert.equal(count("region", region), Number(c), region);
  }
  // Caption repeats the same sector line.
  assert.ok(built.caption.text.includes(sector.body));
});

test("sector counts use the primary (first) sector only", () => {
  const r = rowsInWeek(rows(), MONDAY);
  const corvid = r.find((x) => x.company === "Corvid Security")!;
  assert.equal(corvid.sectors, "cybersecurity; ai");
  assert.equal(primarySector(corvid), "cybersecurity"); // its AI tag is not counted
});

test("one canonical label per sector, from config, everywhere", () => {
  const { r, built } = builtSample();
  const labels = new Set<string>(Object.values(SECTORS).map((s) => s.label));
  const primaries = new Set(r.map((x) => sectorLabel(primarySector(x))));
  const ranking = built.post.slides[1].props as { items: { descriptor: string }[] };
  for (const i of ranking.items) {
    const sec = i.descriptor.split(" · ")[1];
    assert.ok(labels.has(sec) && primaries.has(sec), sec);
  }
  // Secondary-only labels (e.g. Halcyon Grid's "Climate tech", primary "Energy") never appear.
  const secondaryOnly = [...new Set(r.flatMap((x) => x.sectors.split("; ").slice(1)))]
    .map(sectorLabel)
    .filter((l) => !primaries.has(l));
  assert.ok(secondaryOnly.includes("Climate tech"));
  const text = JSON.stringify(built.post.slides) + built.caption.text;
  for (const l of secondaryOnly) assert.ok(!text.includes(l), `"${l}" should not appear`);
  // Hashtags come from primary sectors only.
  const allowed = new Set<string>(r.flatMap((x) => SECTORS[primarySector(x) as keyof typeof SECTORS].hashtags));
  const sectorTags = new Set<string>(Object.values(SECTORS).flatMap((s) => s.hashtags));
  for (const h of built.caption.hashtags) if (sectorTags.has(h)) assert.ok(allowed.has(h), h);
});
