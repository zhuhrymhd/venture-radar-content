/**
 * MARKET SIGNAL and INVESTOR WATCH tests (node:test via tsx), plus the shared
 * data prep: minimum evidence, change vs the previous period, alias
 * normalisation and the variant report, led vs participated, the coverage
 * disclaimer on slides and caption (and the coverage-start guard), FX rules for
 * totals, direction wording, free-text numbers, duplicate rules, LightRanking
 * count items, the funding-log investors / one_liner columns and log:published routing.
 * Sample fixtures (data/samples/analysis/) and temp files only; never the real logs.
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildInvestorWatch, computeWatch, rankInvestors } from "../src/formats/investor-watch/build";
import { parseFocus, parsePeriod, watchNoteSchema } from "../src/formats/investor-watch/schema";
import { buildMarketSignal, computeSignal, previousPeriod } from "../src/formats/market-signal/build";
import { validateMarketSignalData } from "../src/formats/market-signal/schema";
import { fundingLogRowFor } from "../src/formats/funding-alert/log";
import { validatePost } from "../src/carousel/schema";
import { assertCoverageNotes, coverageStart, hasCoverageNote } from "../src/lib/coverage";
import { readLog, type LogRow } from "../src/lib/fundingLog";
import { readFundLog } from "../src/lib/fundLog";
import { canonicalInvestor, investorActivity, NO_ALIASES, parseAliases, variantCandidates } from "../src/lib/investors";
import { checkWatchDuplicate, markWatchPublished, readWatchLog, upsertWatchLogRow, type WatchLogRow } from "../src/lib/investorWatchLog";
import { checkSignalDuplicate, type SignalLogRow } from "../src/lib/marketSignalLog";
import { matchesFilter } from "../src/lib/roundFilter";
import type { Fx } from "../src/lib/totals";

const DIR = "data/samples/analysis";
const ROWS = readLog(join(DIR, "funding-log.csv"));
const FUNDS = readFundLog(join(DIR, "fund-log.csv"));
const ALIASES = parseAliases(JSON.parse(readFileSync(join(DIR, "investor-aliases.json"), "utf8")));
const FX: Fx = (() => {
  const f = JSON.parse(readFileSync(join(DIR, "fx/2026-11-30.json"), "utf8"));
  return { base: "USD", rates: f.rates, rateDate: f.rateDate, source: f.source.name };
})();
const SIGNAL_FILE = "data/market-signal/sample-ai-compliance.json";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Data = any;
const raw = (): Data => JSON.parse(readFileSync(SIGNAL_FILE, "utf8"));
const signal = (edit: (d: Data) => void = () => {}) => {
  const d = raw();
  edit(d);
  return validateMarketSignalData(d, SIGNAL_FILE);
};
const NOV = parsePeriod("2026-11");
const NOTE = watchNoteSchema.parse(JSON.parse(readFileSync(join(DIR, "investor-watch/2026-11.json"), "utf8")));
const watch = (o: Partial<Parameters<typeof buildInvestorWatch>[0]> = {}) =>
  buildInvestorWatch({ period: NOV, focus: null, rows: ROWS, funds: FUNDS, aliases: ALIASES, note: NOTE, sample: true, ...o });

const row = (over: Partial<LogRow>): LogRow => ({
  date: "2026-11-02",
  announced_date: "2026-11-01",
  company: "X",
  stage: "seed",
  amount: "1000000",
  currency: "USD",
  lead_investors: "",
  investors: "",
  region: "europe",
  sectors: "ai",
  one_liner: "does things",
  source_url: "https://example.com/x",
  source_name: "X announcement",
  post_id: "sample-funding-alert-x",
  status: "rendered",
  published_date: "",
  ...over,
});

// --- Shared data prep ------------------------------------------------------------------

test("funding log: investors (all confirmed, leads first) and one_liner come from the alert data file", () => {
  const d = JSON.parse(readFileSync("data/funding/sample-northwind-ai.json", "utf8"));
  const r = fundingLogRowFor(
    { ...d, file: { date: null, sample: true, slug: "northwind-ai" } },
    { postId: "sample-funding-alert-northwind-ai", postDate: "2026-12-10" } as never,
  );
  assert.equal(r.investors, [...d.round.leadInvestors, ...d.round.otherInvestors].join("; "));
  assert.equal(r.one_liner, d.company.oneLiner);
});

test("aliases: variants merge into one investor; case and punctuation are ignored; chains are rejected", () => {
  assert.equal(canonicalInvestor("BW Ventures", ALIASES), "Brightwater Ventures");
  assert.equal(canonicalInvestor("bw ventures.", ALIASES), "Brightwater Ventures");
  const act = investorActivity(
    [
      row({ post_id: "a", lead_investors: "BW Ventures", investors: "BW Ventures; Fjord Seed" }),
      row({ post_id: "b", lead_investors: "Fjord Seed", investors: "Fjord Seed; Brightwater Ventures" }),
      row({ post_id: "c", lead_investors: "", investors: "BRIGHTWATER VENTURES" }),
    ],
    ALIASES,
  );
  const bw = act.find((a) => a.name === "Brightwater Ventures")!;
  assert.equal(bw.rounds.length, 3);
  assert.equal(act.filter((a) => /brightwater|bw/i.test(a.name)).length, 1);
  // Without the alias, "BW Ventures" stays separate (never merged on a guess).
  assert.equal(investorActivity([row({ investors: "BW Ventures" }), row({ post_id: "b", investors: "Brightwater Ventures" })], NO_ALIASES).length, 2);
  assert.throws(() => parseAliases({ aliases: { a16z: "AH", AH: "Andreessen Horowitz" } }), /itself an alias/);
  assert.throws(() => parseAliases({ aliases: { "N.E.A.": "NEA" } }), /maps to itself/);
});

test("aliases: unknown variants are reported for a human, not merged; distinct pairs are silenced", () => {
  const c = variantCandidates(["Ostra Capital", "Ostra Ventures", "New Enterprise Associates", "NEA", "Fjord Seed"], NO_ALIASES);
  assert.deepEqual(
    c.map((x) => [x.a, x.b]),
    [
      ["Ostra Capital", "Ostra Ventures"],
      ["New Enterprise Associates", "NEA"],
    ],
  );
  const silenced = parseAliases({ aliases: {}, distinct: [["Ostra Capital", "Ostra Ventures"]] });
  assert.equal(variantCandidates(["Ostra Capital", "Ostra Ventures"], silenced).length, 0);
  // The real alias file is valid.
  parseAliases(JSON.parse(readFileSync("data/investor-aliases.json", "utf8")));
});

test("led vs participated are counted separately; a round counts once per investor", () => {
  const act = investorActivity(
    [
      row({ post_id: "a", lead_investors: "Dune Capital", investors: "Dune Capital; Fjord Seed" }),
      row({ post_id: "b", lead_investors: "Fjord Seed; Dune Capital", investors: "Fjord Seed; Dune Capital" }),
      row({ post_id: "c", lead_investors: "Harbor Lane", investors: "Harbor Lane; Dune Capital; Dune Capital" }),
    ],
    NO_ALIASES,
  );
  const dune = act.find((a) => a.name === "Dune Capital")!;
  assert.deepEqual([dune.rounds.length, dune.led, dune.participated], [3, 2, 1]);
  const fjord = act.find((a) => a.name === "Fjord Seed")!;
  assert.deepEqual([fjord.rounds.length, fjord.led, fjord.participated], [2, 1, 1]);
  // Sample November: Brightwater led 2 (one as "BW Ventures") and joined 2.
  const s = computeWatch({ rows: ROWS, period: NOV, focus: null, postDate: "2026-12-01", aliases: ALIASES });
  const bw = s.ranked.find((a) => a.name === "Brightwater Ventures")!;
  assert.deepEqual([bw.rounds.length, bw.led, bw.participated], [4, 2, 2]);
  const ranking = watch().post.slides[1].props as { items: { company: string; count: number; descriptor: string }[] };
  assert.equal(ranking.items[0].company, "Brightwater Ventures");
  assert.match(ranking.items[0].descriptor, /^Led 2 · participated in 2 · /);
});

test("round filter: every set dimension must match; keywords match word starts in the oneLiner", () => {
  const f = { sectors: ["ai" as const], keywords: ["audit"] };
  assert.equal(matchesFilter(row({ sectors: "fintech; ai", one_liner: "automates audits with AI" }), f), true);
  assert.equal(matchesFilter(row({ sectors: "fintech", one_liner: "automates audits" }), f), false); // sector missing
  assert.equal(matchesFilter(row({ sectors: "ai", one_liner: "reads auditorium seating" }), f), true); // word start
  assert.equal(matchesFilter(row({ sectors: "ai", one_liner: "preaudit tooling" }), f), false); // not a word start
});

// --- Coverage ----------------------------------------------------------------------------

test("coverage disclaimer: on every log-data slide, the statement body and both captions", () => {
  for (const built of [buildMarketSignal(signal(), ROWS, { fx: FX }), watch()]) {
    assert.match(built.caption.text, /Among rounds covered by Tech & Venture Radar/);
    for (const s of built.post.slides) {
      const p = s.props as { source?: string; body?: string };
      if (s.template.startsWith("Light")) assert.ok(hasCoverageNote(p.source!), `${built.postId} ${s.template}: ${p.source}`);
      if (s.template === "DarkStatement") assert.ok(hasCoverageNote(p.body!));
    }
  }
  const slides = buildMarketSignal(signal(), ROWS, { fx: FX }).post.slides;
  const stripped = slides.map((s) => (s.template === "LightRanking" ? { ...s, props: { ...s.props, source: "Tech & Venture Radar funding log" } } : s));
  assert.throws(() => assertCoverageNotes(stripped as never, "Among rounds covered by Tech & Venture Radar"), /missing on: slide 4 \(LightRanking\)/);
  assert.throws(() => assertCoverageNotes(slides, "We tracked 6 rounds."), /missing on: caption/);
});

test("coverage start: a window or comparison period before the log's first post fails", () => {
  assert.equal(coverageStart(ROWS), "2026-06-01");
  const late = ROWS.filter((r) => r.date >= "2026-09-01");
  assert.throws(() => computeSignal(late, signal(), "2026-12-01", FX), /only covers rounds announced from 2026-09-02[\s\S]*comparison period/);
  assert.throws(() => computeWatch({ rows: late, period: parsePeriod("2026-08"), focus: null, postDate: "2026-09-01", aliases: ALIASES }), /CoverageError|only covers/);
});

// --- MARKET SIGNAL -------------------------------------------------------------------------

test("market signal: fewer than 5 matching rounds fails with 'not enough evidence'", () => {
  assert.throws(
    () => buildMarketSignal(signal((d) => (d.filter.keywords = ["regulatory", "regulations"])), ROWS, { fx: FX }),
    (e: Error) => e.name === "SignalEvidenceError" && /Not enough evidence for a signal: 2 matching round\(s\)[\s\S]*at least 5/.test(e.message),
  );
});

test("market signal: change vs the previous period of the same length is computed correctly", () => {
  const p = previousPeriod("2026-09-01", "2026-11-30");
  assert.deepEqual(p, { from: "2026-06-02", to: "2026-08-31", days: 91 });
  const s = computeSignal(ROWS, signal(), "2026-12-01", FX);
  assert.deepEqual([s.count, s.previousCount, s.change, s.allRounds, s.share], [6, 3, 100, 21, 29]);
  // Falling: drop three matching window rounds by moving them out of the window.
  const moved = ROWS.map((r) => (["Clausewise", "Proofstack", "Compliant Cloud"].includes(r.company) ? { ...r, sectors: "edtech" } : r));
  const extra = [1, 2, 3].map((i) => row({ post_id: `p${i}`, date: "2026-07-02", announced_date: `2026-07-0${i}`, sectors: "ai", one_liner: "audits AI models" }));
  const fall = computeSignal([...moved, ...extra, ...[1, 2].map((i) => row({ post_id: `w${i}`, date: "2026-10-02", announced_date: "2026-10-01", one_liner: "audits payroll" }))], signal(), "2026-12-01", FX);
  assert.deepEqual([fall.count, fall.previousCount, fall.change], [5, 6, -17]);
  // None in the previous period → change is null ("new"), shown as a count tile, never a percentage.
  const none = computeSignal(
    ROWS.map((r) => (r.announced_date < "2026-09-01" && matchesFilter(r, signal().filter) ? { ...r, sectors: "edtech" } : r)),
    signal(),
    "2026-12-01",
    FX,
  );
  assert.equal(none.change, null);
  // The stat tiles show the change with its direction in the label.
  const tiles = (buildMarketSignal(signal(), ROWS, { fx: FX }).post.slides[2].props as { stats: { value: number; kind: string; label: string }[] }).stats;
  assert.deepEqual(tiles[2], { value: 100, kind: "percent", label: "more matching rounds than the period before", tag: "vs 2 Jun – 31 Aug 2026" });
  assert.equal(tiles[3].label, "of all rounds we covered in the period");
});

test("market signal: rows logged after the post date are ignored (re-runs give the same numbers)", () => {
  const later = row({ post_id: "late", date: "2026-12-20", announced_date: "2026-11-29", one_liner: "audits AI models" });
  assert.equal(computeSignal([...ROWS, later], signal(), "2026-12-01", FX).count, 6);
});

test("FX rules for totals: mixed currencies need FX (approx. USD); one currency is exact without FX", () => {
  assert.throws(() => buildMarketSignal(signal(), ROWS), /need an FX file/);
  const built = buildMarketSignal(signal(), ROWS, { fx: FX });
  assert.match(built.caption.text, /totalling approx\. USD 130M/);
  assert.match(built.caption.text, /FX \(total and ranking\): Sample FX rates \(fictional\), 30 Nov 2026/);
  const tiles = (built.post.slides[2].props as { stats: { label: string; currency?: string }[] }).stats;
  assert.equal(tiles[1].currency, "USD");
  assert.match(tiles[1].label, /approx\., in USD/);
  assert.match((built.post.slides[3].props as { source: string }).source, /FX: Sample FX rates/);
  // Ranking uses converted amounts: Vigil Audit £21M ranks above Regula AI $25M.
  const items = (built.post.slides[3].props as { items: { company: string }[] }).items.map((i) => i.company);
  assert.deepEqual(items.slice(0, 3), ["Sentinel Ledger", "Vigil Audit", "Regula AI"]);
  // Single currency: exact total, no FX needed.
  const usd = ROWS.map((r) => ({ ...r, currency: "USD" }));
  assert.match(buildMarketSignal(signal(), usd).caption.text, /totalling \$\d/);
});

test("market signal: direction words must match the computed change", () => {
  assert.throws(
    () => buildMarketSignal(signal((d) => (d.copy.headline = "AI for compliance is [[cooling]]")), ROWS, { fx: FX }),
    /says "cooling", but matching rounds didn't fall/,
  );
  // 5 vs 5: flat, so "more" fails.
  const flat = ROWS.filter((r) => !["Clausewise", "Sentinel Ledger", "Proofstack"].includes(r.company));
  const extra = [
    ...[1, 2].map((i) => row({ post_id: `e${i}`, date: "2026-10-02", announced_date: "2026-10-01", one_liner: "audits AI" })),
    ...[1, 2].map((i) => row({ post_id: `p${i}`, date: "2026-07-02", announced_date: "2026-07-01", one_liner: "audits AI" })),
  ];
  assert.throws(() => buildMarketSignal(signal(), [...flat, ...extra], { fx: FX }), /says "more", but matching rounds didn't rise \(5 matching rounds vs 5/);
});

test("market signal: free-text numbers, unknown placeholders and a filter without sectors or keywords fail", () => {
  assert.throws(() => signal((d) => (d.copy.headline = "AI compliance drew [[six rounds]] in 90 days")), /free-text number/);
  assert.throws(() => signal((d) => (d.analysis.body = "Rounds rose 100% this quarter.")), /free-text number/);
  assert.throws(() => signal((d) => (d.copy.headline = "AI compliance drew [[{{rounds}}]]")), /isn't a market signal placeholder/);
  assert.throws(() => signal((d) => (d.filter = { regions: ["europe"] })), /needs sectors and\/or keywords/);
  assert.throws(() => signal((d) => (d.window = { from: "2026-11-01", to: "2026-11-14" })), /use 28–184/);
  const ok = buildMarketSignal(signal((d) => (d.copy.headline = "AI for compliance drew [[{{count}} rounds]], {{change}}")), ROWS, { fx: FX });
  assert.equal((ok.post.slides[0].props as { headline: string }).headline, "AI for compliance drew [[6 rounds]], +100%");
});

test("market signal: the optional external stat must cite a primary source and replaces the share tile", () => {
  const withStat = (type: string) =>
    signal((d) => {
      d.sources = [{ name: "Halden Research", url: "https://example.com/halden", date: "2026-11-15", type }];
      d.externalStat = { value: 41, kind: "percent", label: "of banks plan to buy AI compliance tools", source: 0, asOf: "2026" };
      d.analysis.body = "Buyers want explainable tools.";
    });
  assert.throws(() => withStat("media"), /must cite the primary source/);
  const built = buildMarketSignal(withStat("report"), ROWS, { fx: FX });
  const tiles = (built.post.slides[2].props as { stats: { label: string; tag: string }[] }).stats;
  assert.equal(tiles.length, 4);
  assert.deepEqual([tiles[3].label, tiles[3].tag], ["of banks plan to buy AI compliance tools", "2026 · Halden Research"]);
  assert.match(built.caption.text, /Separately, Halden Research reports 41% of banks plan to buy AI compliance tools \(2026\)\./);
});

test("market signal: same theme within 30 days needs isUpdate", () => {
  const logged: SignalLogRow = {
    date: "2026-11-20",
    theme_slug: "ai-compliance",
    window_from: "2026-08-01",
    window_to: "2026-10-31",
    rounds: "5",
    filter: "",
    post_id: "2026-11-20-market-signal-ai-compliance",
    status: "rendered",
    published_date: "",
  };
  const c = { postId: "2026-12-01-market-signal-ai-compliance", themeSlug: "ai-compliance", postDate: "2026-12-01" };
  assert.throws(() => checkSignalDuplicate([logged], c), /already posted within 30 days/);
  assert.equal(checkSignalDuplicate([logged], { ...c, isUpdate: true, updateReason: "new quarter" }).length, 1);
  assert.deepEqual(checkSignalDuplicate([{ ...logged, date: "2026-10-20" }], c), []);
});

test("market signal: slides, caption length and hashtags", () => {
  const built = buildMarketSignal(signal(), ROWS, { fx: FX });
  assert.deepEqual(
    built.post.slides.map((s) => s.template),
    ["DarkHero", "DarkStatement", "LightStatGrid", "LightRanking", "LightText", "Outro"],
  );
  assert.equal((built.post.slides[0].props as { label: string }).label, "Market signal");
  assert.ok(built.caption.words >= 50 && built.caption.words <= 100);
  assert.equal(built.caption.hashtags[0], "#MarketSignal");
  assert.match(built.caption.text, /\nOur read: /);
  assert.match(built.caption.text, /Theme filter: sector AI; oneLiner keywords/);
});

// --- INVESTOR WATCH -------------------------------------------------------------------------

test("investor watch: fewer than 10 rounds fails; no investor with 2+ rounds fails", () => {
  assert.throws(() => watch({ focus: parseFocus("middle-east") }), /Only 2 round\(s\)[\s\S]*at least 10/);
  const singles = Array.from({ length: 10 }, (_, i) => row({ post_id: `s${i}`, investors: `Firm ${i}`, date: "2026-06-01" }));
  assert.throws(
    () => buildInvestorWatch({ period: NOV, focus: null, rows: singles, aliases: NO_ALIASES, sample: true }),
    /No investor appears in 2 or more/,
  );
});

test("investor watch: ranking keeps tie groups together and only ranks investors with 2+ rounds", () => {
  const s = computeWatch({ rows: ROWS, period: NOV, focus: null, postDate: "2026-12-01", aliases: ALIASES });
  assert.deepEqual(
    s.ranked.map((a) => [a.name, a.rounds.length, a.led]),
    [
      ["Brightwater Ventures", 4, 2],
      ["Harbor Lane Capital", 3, 3],
      ["Northlake Capital", 3, 1],
      ["Dune Capital", 2, 2],
    ],
  );
  // Fjord Seed and Granite Peak Partners tie (2 rounds, 1 led): both left out rather than one picked.
  assert.deepEqual(s.notShown.map((a) => a.name).sort(), ["Fjord Seed", "Granite Peak Partners"]);
  // A first tie group longer than the list: 5 shown alphabetically, flagged.
  const many = Array.from({ length: 7 }, (_, i) => ({ name: `F${i}`, key: `f${i}`, rounds: [row({}), row({})], led: 0, participated: 2 }));
  const r = rankInvestors(many);
  assert.equal(r.ranked.length, 5);
  assert.equal(r.tieCut, true);
});

test("investor watch: slides, focus, funds slide, caption and period parsing", () => {
  const built = watch();
  assert.deepEqual(
    built.post.slides.map((s) => s.template),
    ["DarkHero", "LightRanking", "LightText", "LightFundList", "LightText", "Outro"],
  );
  assert.equal((built.post.slides[0].props as { headline: string }).headline, "Most active investors in [[November 2026]]");
  assert.ok(built.caption.words >= 50 && built.caption.words <= 100);
  assert.equal(built.caption.hashtags[0], "#InvestorWatch");
  assert.equal(built.postId, "sample-investor-watch-2026-11");
  // No note → no Analysis slide; no funds in the period → no funds slide.
  const bare = watch({ note: undefined, funds: [] });
  assert.deepEqual(bare.post.slides.map((s) => s.template), ["DarkHero", "LightRanking", "LightText", "Outro"]);
  // Focus filters the rounds (Europe: 5 of the 12, too few).
  assert.throws(() => watch({ focus: parseFocus("europe") }), /Only 5 round\(s\)[\s\S]*Europe/);
  assert.throws(() => parseFocus("mars"), /neither a region/);
  assert.deepEqual(parsePeriod("2026-02"), { id: "2026-02", from: "2026-02-01", to: "2026-02-28", label: "February 2026", month: true });
  assert.equal(parsePeriod("2026-10-01..2026-12-31").id, "2026-10-01-to-2026-12-31");
  assert.throws(() => parsePeriod("2026-01-01..2026-06-30"), /at most 92/);
  assert.throws(() => watch({ postDate: "2026-11-30" }), /only after the period is over/);
  assert.throws(() => watchNoteSchema.parse({ analysis: { headline: "x", body: "Three firms did 40% of rounds." } }), /free-text number/);
});

test("investor watch: one post per period + focus unless isUpdate; log:published routes investor-watch ids", () => {
  const logged: WatchLogRow = {
    date: "2026-12-01",
    period_from: "2026-11-01",
    period_to: "2026-11-30",
    focus: "",
    rounds: "12",
    top_investors: "A; B",
    post_id: "2026-12-01-investor-watch-2026-11",
    status: "rendered",
    published_date: "",
  };
  const c = { postId: "2026-12-05-investor-watch-2026-11", from: "2026-11-01", to: "2026-11-30", focus: "" };
  assert.throws(() => checkWatchDuplicate([logged], c), /already posted/);
  assert.deepEqual(checkWatchDuplicate([logged], { ...c, focus: "europe" }), []);
  assert.equal(checkWatchDuplicate([logged], { ...c, isUpdate: true, updateReason: "more rounds logged" }).length, 1);
  const dir = mkdtempSync(join(tmpdir(), "watch-log-"));
  const path = join(dir, "investor-watch-log.csv");
  upsertWatchLogRow(path, logged);
  const out = execFileSync("node_modules/.bin/tsx", ["scripts/log.mts", "published", logged.post_id, "--date=2026-12-02", `--log=${path}`], { encoding: "utf8" });
  assert.match(out, /marked published on 2026-12-02/);
  assert.equal(readWatchLog(path)[0].status, "published");
  assert.throws(() => markWatchPublished(path, logged.post_id, "2026-12-03"), /already marked published/);
});

// --- LightRanking count items ----------------------------------------------------------------

test("LightRanking: count rankings validate; money and count can't mix; no fx or {{total}} with counts", () => {
  const base = { id: "t-ranking", date: "2026-12-01", format: "test", caption: "x", sources: [{ name: "x", url: "https://x.io", date: "2026-12-01" }] };
  const slides = (props: object) => [
    { template: "DarkHero", props: { label: "x", headline: "[[x]]" } },
    { template: "LightRanking", props },
    { template: "Outro", props: {} },
  ];
  const ok = { label: "x", headline: "[[Top]] investors", items: [{ company: "A", count: 3, countUnit: "rounds" }], source: "s" };
  validatePost({ ...base, slides: slides(ok) });
  assert.throws(() => validatePost({ ...base, slides: slides({ ...ok, items: [...ok.items, { company: "B", money: { amount: 1, currency: "USD" } }] }) }), /same kind/);
  assert.throws(() => validatePost({ ...base, slides: slides({ ...ok, headline: "[[{{total}}]]" }) }), /only for rankings by amount/);
  assert.throws(() => validatePost({ ...base, slides: slides({ ...ok, items: [{ company: "A", count: 3 }] }) }), /countUnit/);
});

test("backfill: fills investors and one_liner from the data files and reports rows without one", () => {
  const dir = mkdtempSync(join(tmpdir(), "backfill-"));
  const log = join(dir, "funding-log.csv");
  const header = "date,announced_date,company,stage,amount,currency,lead_investors,region,sectors,source_url,source_name,post_id,status,published_date";
  writeFileSync(
    log,
    `${header}\n2026-12-09,2026-12-08,Donna,series-a,12000000,USD,Newion,europe,ai; saas,https://x.io,Donna,2026-12-09-funding-alert-donna,rendered,\n` +
      `2026-12-09,2026-12-08,Ghost,seed,1,USD,,europe,ai,https://y.io,Ghost,2026-12-09-funding-alert-ghost,rendered,\n`,
  );
  const out = execFileSync("node_modules/.bin/tsx", ["scripts/backfill-funding-log.mts", `--log=${log}`], { encoding: "utf8" });
  assert.match(out, /Updated 1 of 2/);
  assert.match(out, /No data file for 1 row[\s\S]*ghost/);
  const rows = readLog(log);
  assert.match(rows[0].investors, /^Newion; Pitchdrive/);
  assert.equal(rows[0].one_liner, "builds a voice-first AI assistant for field sales teams");
});
