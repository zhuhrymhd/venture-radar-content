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
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildInvestorWatch, computeWatch, rankInvestors, watchAnalysisFacts } from "../src/formats/investor-watch/build";
import { parseFocus, parsePeriod, watchNoteSchema } from "../src/formats/investor-watch/schema";
import { buildMarketSignal, computeSignal, previousPeriod, signalAnalysisFacts } from "../src/formats/market-signal/build";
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
import { formatStat, statProblems } from "../src/lib/stats";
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

/** The fixture log with every theme round moved out of the theme (coverage unchanged), plus n synthetic theme rounds per period. */
const NEUTRAL = ROWS.map((r) => (matchesFilter(r, signal().filter) ? { ...r, sectors: "edtech" } : r));
const themed = (n: number, month: string, tag: string) =>
  Array.from({ length: n }, (_, i) =>
    row({ post_id: `${tag}${i}`, date: `${month}-25`, announced_date: `${month}-${String(i + 1).padStart(2, "0")}`, sectors: "ai", one_liner: "audits AI models" }),
  );
/** prev = theme rounds in the comparison period (Jun–Aug), cur = in the window (Sep–Nov). */
const scenario = (prev: number, cur: number) => [...NEUTRAL, ...themed(prev, "2026-07", "p"), ...themed(cur, "2026-10", "c")];
type Tile = { value: number; kind: string; label: string; tag: string; versus?: number };
const tilesOf = (b: ReturnType<typeof buildMarketSignal>) => (b.post.slides[2].props as { stats: Tile[] }).stats;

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
  // Sample November: Brightwater led 3 (one as "BW Ventures") and joined 1.
  const s = computeWatch({ rows: ROWS, period: NOV, focus: null, postDate: "2026-12-01", aliases: ALIASES });
  const bw = s.ranked.find((a) => a.name === "Brightwater Ventures")!;
  assert.deepEqual([bw.rounds.length, bw.led, bw.participated], [4, 3, 1]);
  const ranking = watch().post.slides[1].props as { items: { company: string; count: number; descriptor: string }[] };
  assert.equal(ranking.items[0].company, "Brightwater Ventures");
  assert.match(ranking.items[0].descriptor, /^Led 3 · participated in 1 · /);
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

test("market signal: fewer than 8 matching rounds fails with 'not enough evidence'", () => {
  assert.throws(
    () => buildMarketSignal(signal((d) => (d.filter.keywords = ["regulatory", "regulations"])), ROWS, { fx: FX }),
    (e: Error) => e.name === "SignalEvidenceError" && /Not enough evidence for a signal: 3 matching round\(s\)[\s\S]*at least 8/.test(e.message),
  );
  assert.throws(() => buildMarketSignal(signal(), scenario(3, 7)), /Not enough evidence for a signal: 7 matching round\(s\)/);
  assert.equal(buildMarketSignal(signal(), scenario(3, 8)).stats.count, 8);
});

test("market signal: the previous period is computed; 9 vs 3 is shown as counts, never as a % change", () => {
  const p = previousPeriod("2026-09-01", "2026-11-30");
  assert.deepEqual(p, { from: "2026-06-02", to: "2026-08-31", days: 91 });
  const s = computeSignal(ROWS, signal(), "2026-12-01", FX);
  assert.deepEqual([s.count, s.previousCount, s.comparison, s.change, s.allRounds, s.share], [9, 3, "counts", null, 24, 38]);
  const built = buildMarketSignal(signal(), ROWS, { fx: FX });
  assert.deepEqual(tilesOf(built)[2], { value: 9, kind: "versus", versus: 3, label: "matching rounds, this period vs the period before", tag: "vs 2 Jun – 31 Aug 2026" });
  assert.equal(formatStat(tilesOf(built)[2] as never), "9 vs 3");
  assert.match(built.caption.text, /That compares with 3 in the previous 91 days \(2 Jun – 31 Aug 2026\)\./);
  assert.doesNotMatch(built.caption.text, /[+−-]\d+%/);
  assert.match((built.post.slides[1].props as { body: string }).body, /: 9 of 24 in 1 Sep – 30 Nov 2026, up from 3 in the previous 91 days\.$/);
  // {{change}} needs a base of 10; {{count}} vs {{previous}} is the way to say it.
  assert.throws(
    () => buildMarketSignal(signal((d) => (d.copy.statsHeadline = "Matching rounds [[{{change}}]]")), ROWS, { fx: FX }),
    /copy\.statsHeadline uses \{\{change\}\}, but the previous period had 3[\s\S]*at least 10[\s\S]*\{\{count\}\} vs \{\{previous\}\}/,
  );
});

test("market signal: a % change only from a base of 10 previous matching rounds", () => {
  const up = buildMarketSignal(signal(), scenario(10, 12));
  assert.deepEqual([up.stats.comparison, up.stats.change], ["percent", 20]);
  assert.deepEqual(tilesOf(up)[2], { value: 20, kind: "percent", label: "more matching rounds than the period before", tag: "vs 2 Jun – 31 Aug 2026" });
  assert.match(up.caption.text, /Matching rounds in the previous 91 days \(2 Jun – 31 Aug 2026\): 10 \(\+20%\)\./);
  const down = buildMarketSignal(signal((d) => ((d.copy.headline = "AI for compliance drew [[fewer rounds]]"), (d.copy.statement = "Fewer of the AI rounds we track target [[compliance work]]"))), scenario(12, 9));
  assert.deepEqual([down.stats.change, tilesOf(down)[2].value, tilesOf(down)[2].label], [-25, 25, "fewer matching rounds than the period before"]);
  // A base of 9 still shows counts.
  assert.equal(tilesOf(buildMarketSignal(signal(), scenario(9, 12)))[2].kind, "versus");
});

test("market signal: fewer than 3 previous matching rounds → current period only, no more / fewer claim", () => {
  const rows = scenario(2, 9);
  // The sample headline says "more": no comparison, so it fails.
  assert.throws(() => buildMarketSignal(signal(), rows), /says "more", but matching rounds didn't rise \(the previous period had only 2 matching round\(s\), too few to compare/);
  assert.throws(
    () => buildMarketSignal(signal((d) => ((d.copy.headline = "AI for compliance: [[a theme to watch]]"), (d.copy.statement = "AI compliance tools drew [[{{previous}}]] before"))), rows),
    /copy\.statement uses \{\{previous\}\}[\s\S]*a comparison needs at least 3/,
  );
  const ok = buildMarketSignal(
    signal((d) => {
      d.copy.headline = "AI for compliance: [[a theme to watch]]";
      d.copy.statement = "Compliance work is a [[visible AI theme]] in our data";
    }),
    rows,
  );
  assert.equal(ok.stats.comparison, "none");
  const tiles = tilesOf(ok);
  assert.deepEqual(tiles.map((t) => t.label), ["rounds matching the theme", "raised in these rounds", "of all rounds we covered in the period"]);
  assert.doesNotMatch((ok.post.slides[1].props as { body: string }).body, /previous|up from|down from/);
  assert.doesNotMatch(ok.caption.text, /previous \d+ days|compares with/);
  assert.match((ok.post.slides[2].props as { source: string }).source, /Tech & Venture Radar, 1 Sep – 30 Nov 2026/);
});

test("market signal: the hero says it's our coverage (default highlight, or the copy says so)", () => {
  const built = buildMarketSignal(signal(), ROWS, { fx: FX });
  assert.equal((built.post.slides[0].props as { highlight: string }).highlight, "In rounds we track · 1 Sep – 30 Nov 2026");
  assert.throws(() => buildMarketSignal(signal((d) => (d.copy.highlight = "Compliance AI")), ROWS, { fx: FX }), /hero slide must say these are rounds we track/);
  buildMarketSignal(signal((d) => (d.copy.highlight = "Rounds we track")), ROWS, { fx: FX });
});

test("market signal: rows logged after the post date are ignored (re-runs give the same numbers)", () => {
  const later = row({ post_id: "late", date: "2026-12-20", announced_date: "2026-11-29", one_liner: "audits AI models" });
  assert.equal(computeSignal([...ROWS, later], signal(), "2026-12-01", FX).count, 9);
});

test("FX rules for totals: mixed currencies need FX (approx. USD); one currency is exact without FX", () => {
  assert.throws(() => buildMarketSignal(signal(), ROWS), /need an FX file/);
  const built = buildMarketSignal(signal(), ROWS, { fx: FX });
  assert.match(built.caption.text, /totalling approx\. USD 153M/);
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
  // 9 vs 9: flat, so "more" fails.
  assert.throws(() => buildMarketSignal(signal(), scenario(9, 9)), /says "more", but matching rounds didn't rise \(9 matching rounds vs 9/);
  // The analysis headline is checked too.
  assert.throws(
    () => buildMarketSignal(signal((d) => ((d.copy.headline = "AI for compliance: [[a theme to watch]]"), (d.analysis.headline = "Demand is [[cooling]]"))), ROWS, { fx: FX }),
    /analysis\.headline says "cooling"/,
  );
});

test("market signal: free-text numbers, unknown placeholders and a filter without sectors or keywords fail", () => {
  assert.throws(() => signal((d) => (d.copy.headline = "AI compliance drew [[six rounds]] in 90 days")), /free-text number/);
  assert.throws(() => signal((d) => (d.analysis.body = "Rounds rose 100% this quarter.")), /free-text number/);
  assert.throws(() => signal((d) => (d.copy.headline = "AI compliance drew [[{{rounds}}]]")), /isn't a market signal placeholder/);
  assert.throws(() => signal((d) => (d.filter = { regions: ["europe"] })), /needs sectors and\/or keywords/);
  assert.throws(() => signal((d) => (d.window = { from: "2026-11-01", to: "2026-11-14" })), /use 28–184/);
  const ok = buildMarketSignal(signal((d) => (d.copy.headline = "AI for compliance drew [[{{count}} rounds]] vs {{previous}}")), ROWS, { fx: FX });
  assert.equal((ok.post.slides[0].props as { headline: string }).headline, "AI for compliance drew [[9 rounds]] vs 3");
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

test("market signal: the build's facts for the analysis match the computed numbers", () => {
  const f = signalAnalysisFacts(computeSignal(ROWS, signal(), "2026-12-01", FX));
  assert.equal(f[0], "Matching rounds: 9 of 24 covered in the window (38%), totalling approx. USD 153M.");
  assert.match(f[1], /counts only[\s\S]*9 vs 3 → UP; no % change/);
  assert.equal(f[3], "By region: Europe 6, North America 3.");
  assert.match(signalAnalysisFacts(computeSignal(scenario(2, 9), signal(), "2026-12-01"))[1], /^NO comparison/);
});

test("stats: the versus kind formats current vs previous and is checked", () => {
  assert.equal(formatStat({ value: 9, kind: "versus", versus: 3 }), "9 vs 3");
  assert.equal(formatStat({ value: 1200, kind: "versus", versus: 0 }), "1,200 vs 0");
  assert.match(statProblems({ value: 9, kind: "versus" }).join(" "), /needs "versus"/);
  assert.match(statProblems({ value: 9, kind: "count", versus: 3 }).join(" "), /only for kind "versus"/);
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
      ["Brightwater Ventures", 4, 3],
      ["Harbor Lane Capital", 3, 3],
      ["Northlake Capital", 3, 1],
      ["Fjord Seed", 2, 1],
    ],
  );
  assert.deepEqual(s.notShown, []);
  // A tie group that doesn't fit is left out whole rather than one picked: 4 ranked, E and F (2 rounds, 1 led) both out.
  const act = (name: string, rounds: number, led: number) => ({ name, key: name, rounds: Array.from({ length: rounds }, () => row({})), led, participated: rounds - led });
  const g = rankInvestors([act("A", 4, 2), act("B", 3, 3), act("C", 3, 1), act("D", 2, 2), act("E", 2, 1), act("F", 2, 1)]);
  assert.deepEqual(g.ranked.map((a) => a.name), ["A", "B", "C", "D"]);
  assert.deepEqual(g.notShown.map((a) => a.name), ["E", "F"]);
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

test("investor watch: the mix slide and caption say 'the top N investors', never a bare 'they'", () => {
  const built = watch();
  const mix = built.post.slides[2].props as { label: string; headline: string; body: string };
  assert.equal(mix.label, "Where the top 4 invested");
  assert.equal(mix.headline, "[[AI]] drew 4 of the 9 rounds backed by the top 4 investors");
  const facts = built.caption.text.split("\nOur read:")[0];
  assert.match(facts, /Rounds backed by the top 4 investors, by primary sector: AI 4/);
  for (const t of [mix.label, mix.headline, mix.body, facts]) assert.doesNotMatch(t, /\b(they|their|them)\b/i);
});

test("investor watch: analysis claims about leading vs joining must match the computed numbers", () => {
  const s = computeWatch({ rows: ROWS, period: NOV, focus: null, postDate: "2026-12-01", aliases: ALIASES });
  const facts = watchAnalysisFacts(s);
  assert.match(facts.join("\n"), /Ranked investors together: led 8, participated 4 → they mostly LED \(67% led\)/);
  assert.match(facts.join("\n"), /Top primary sector of those rounds: AI 4 of 9 \(44%\)/);
  const note = (body: string) => watchNoteSchema.parse({ sample: true, analysis: { headline: "Repeat backers are [[doubling down]]", body } });
  assert.throws(
    () => watch({ note: note("The busiest firms kept coming back to AI, often joining rounds rather than leading them.") }),
    /analysis\.body says "often joining"[\s\S]*led 8 and participated in 4/,
  );
  // The sample note now says what the numbers show.
  assert.match(NOTE.analysis!.body, /mostly led/);
  watch();
  // With mostly participations, "rather than leading" passes and "mostly led" fails.
  const joiners = ROWS.map((r) => (r.announced_date >= "2026-11-01" && r.lead_investors ? { ...r, lead_investors: "Solo Lead" } : r));
  watch({ rows: joiners, note: note("The busiest firms joined rounds rather than leading them.") });
  assert.throws(() => watch({ rows: joiners, note: note("The busiest firms mostly led their rounds.") }), /didn't mostly lead/);
});

// --- Fixture consistency ------------------------------------------------------------------------

test("sample fixtures agree with the sample data files they stand for (no drift)", () => {
  const split = (s: string) => s.split(";").map((x) => x.trim()).filter(Boolean);
  for (const dir of [DIR, "data/samples/week-in-vc"]) {
    for (const r of readFundLog(join(dir, "fund-log.csv"))) {
      const f = `data/funds/${r.post_id.replace("sample-vc-movement-", "sample-")}.json`;
      if (!existsSync(f)) continue;
      const d = JSON.parse(readFileSync(f, "utf8"));
      const size = d.fund.size === "undisclosed" ? { amount: "", currency: "" } : { amount: String(d.fund.size.amount), currency: d.fund.size.currency };
      assert.deepEqual(
        [r.firm, r.firm_type, r.fund, r.size, r.currency, r.size_type, split(r.regions), split(r.sectors)],
        [d.firm.name, d.firm.type, d.fund.name, size.amount, size.currency, d.sizeType, d.focus.regions, d.focus.sectors],
        `${dir}/fund-log.csv row ${r.post_id} disagrees with ${f}`,
      );
    }
    for (const r of readLog(join(dir, "funding-log.csv"))) {
      const f = `data/funding/${r.post_id.replace("sample-funding-alert-", "sample-")}.json`;
      if (existsSync(f)) {
        const d = JSON.parse(readFileSync(f, "utf8"));
        const got = [r.stage, r.amount, r.currency, split(r.lead_investors), r.region, split(r.sectors)];
        assert.deepEqual(got, [d.round.stage, String(d.round.amount), d.round.currency, d.round.leadInvestors, d.tags.region, d.tags.sector], `${dir} row ${r.post_id} disagrees with ${f}`);
        if (r.investors) assert.deepEqual(split(r.investors), [...d.round.leadInvestors, ...d.round.otherInvestors], `${dir} row ${r.post_id}: investors`);
        if (r.one_liner) assert.equal(r.one_liner, d.company.oneLiner, `${dir} row ${r.post_id}: one_liner`);
      }
      // Spotlight samples that link this funding alert.
      for (const sf of ["data/spotlights/sample-lumora-health.json", "data/spotlights/sample-sabkha-labs.json"]) {
        const sp = JSON.parse(readFileSync(sf, "utf8"));
        const lr = sp.funding?.lastRound;
        if (!lr || sp.company.name !== r.company) continue;
        assert.deepEqual([r.stage, r.amount, r.currency, split(r.lead_investors)[0]], [lr.stage, String(lr.amount.amount), lr.amount.currency, lr.leadInvestors[0]], `${dir} row ${r.post_id} disagrees with ${sf}`);
      }
    }
  }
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
