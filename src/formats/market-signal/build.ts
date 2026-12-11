/**
 * MARKET SIGNAL: one emerging investment theme, computed from the funding log.
 *
 *   DarkHero        label "Market signal", headline (figures only via placeholders),
 *                   highlight "In rounds we track · <window>" (the hero must say it's our coverage)
 *   DarkStatement   the signal in one line; body = the computed comparison, "Among rounds covered by …"
 *   LightStatGrid   rounds in the theme, total raised, the comparison with the previous period
 *                   (% change from a base of 10, "9 vs 3" from 3, none below 3),
 *                   share of all covered rounds (or the external stat, when given)
 *   LightRanking    the largest example rounds from the log
 *   LightText       "Analysis" (opinion)
 *   Outro
 *
 * Every figure is computed here from log rows (rendered or published) that were
 * logged on or before the post date, so a re-run gives the same numbers. Our log
 * is not the whole market: every log figure says "among rounds covered by Tech &
 * Venture Radar" on the slide source line and in the caption.
 */

import { REGIONS, STAGES, type Region, type Stage } from "../../config/funding";
import {
  HERO_COVERAGE,
  MIN_COMPARISON_ROUNDS,
  MIN_PERCENT_BASE,
  MIN_SIGNAL_ROUNDS,
  SIGNAL_HASHTAGS,
  SIGNAL_OUTRO_TAGLINE,
  SIGNAL_TOP_EXAMPLES,
  SIGNAL_WORDING,
} from "../../config/marketSignal";
import { SECTORS, type Sector } from "../../config/sectors";
import type { Slide } from "../../carousel/schema";
import type { StatTileProps } from "../../templates/schemas";
import { assembleCaption } from "../../lib/caption";
import { assertCleanCopy } from "../../lib/copyGuard";
import { assertCoverageNotes, assertCovered, COVERAGE_PHRASE, coverageSourceLine } from "../../lib/coverage";
import { addDays, daysBetween, formatDate, formatDateRange } from "../../lib/dates";
import { sourceNameOf, type LogRow } from "../../lib/fundingLog";
import { pickHashtags } from "../../lib/hashtags";
import { formatMoney, type Money } from "../../lib/money";
import { fillPlaceholders } from "../../lib/placeholders";
import { describeFilter, matchesFilter, rowsMissingOneLiner } from "../../lib/roundFilter";
import { formatStat } from "../../lib/stats";
import { storyPost, storyPostId, type BuiltStory } from "../../lib/story";
import { listJoin } from "../../lib/text";
import { computeTotal, DataRuleError, rankByAmount, type Fx, type Total } from "../../lib/totals";
import type { MarketSignalData } from "./schema";

export const SIGNAL_FORMAT_ID = "market-signal";
const LABEL = "Market signal";
const TAG_MAX = 48;

export class SignalEvidenceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SignalEvidenceError";
  }
}

export const postIdFor = (d: MarketSignalData) => storyPostId(SIGNAL_FORMAT_ID, d.file);
export const postDateOf = (d: MarketSignalData) => d.file.date ?? addDays(d.window.to, 1);

const moneyOf = (r: LogRow): Money => ({ amount: Number(r.amount), currency: r.currency });
const splitList = (s: string) =>
  s
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean);
const primarySector = (r: LogRow) => splitList(r.sectors)[0] ?? "";
const sectorLabel = (k: string) => (k in SECTORS ? SECTORS[k as Sector].label : k);
const regionLabel = (k: string) => (k in REGIONS ? (REGIONS[k as Region].label ?? "Other") : k);
const stageLabel = (k: string) => (k in STAGES ? STAGES[k as Stage].label : k);
const inRange = (r: LogRow, from: string, to: string) => r.announced_date >= from && r.announced_date <= to;

/** The comparison period: the same number of days, just before the window. */
export const previousPeriod = (from: string, to: string) => {
  const days = daysBetween(from, to) + 1;
  return { from: addDays(from, -days), to: addDays(from, -1), days };
};

export type SignalStats = {
  window: { from: string; to: string; days: number };
  previous: { from: string; to: string; days: number };
  theme: LogRow[];
  all: LogRow[];
  previousTheme: LogRow[];
  count: number;
  allRounds: number;
  previousCount: number;
  /**
   * How the previous period is compared: "none" (fewer than 3 matching rounds: current period
   * only), "counts" (3–9: "9 vs 3", no %), "percent" (10+: % change).
   */
  comparison: "none" | "counts" | "percent";
  /** % change in matching rounds vs the previous period (rounded); only for comparison "percent". */
  change: number | null;
  /** Matching rounds as a % of all covered rounds in the window (rounded). */
  share: number;
  total: Total;
  examples: { row: LogRow; money: Money }[];
  fx?: Fx;
};

/**
 * Computes the signal from the log. Throws CoverageError when the log doesn't
 * cover the comparison period, SignalEvidenceError with fewer than 8 matching
 * rounds, and DataRuleError for mixed currencies without FX.
 */
export const computeSignal = (allRows: readonly LogRow[], d: Pick<MarketSignalData, "filter" | "window">, postDate: string, fx?: Fx): SignalStats => {
  const { from, to } = d.window;
  const previous = previousPeriod(from, to);
  // Coverage start comes from the whole log (our first post); counts only from rows logged by the post date.
  assertCovered(allRows, previous.from, previous.to, "the comparison period");
  const rows = allRows.filter((r) => r.date <= postDate);
  const all = rows.filter((r) => inRange(r, from, to));
  const prevAll = rows.filter((r) => inRange(r, previous.from, previous.to));
  const missing = rowsMissingOneLiner([...all, ...prevAll], d.filter);
  if (missing.length) {
    throw new DataRuleError(
      `${missing.length} round(s) in the window or comparison period have no one_liner, so the keyword filter can't judge them ` +
        `(${missing.map((r) => r.post_id).join(", ")}). Run npm run log:backfill.`,
    );
  }
  const theme = all.filter((r) => matchesFilter(r, d.filter));
  const previousTheme = prevAll.filter((r) => matchesFilter(r, d.filter));
  if (theme.length < MIN_SIGNAL_ROUNDS) {
    throw new SignalEvidenceError(
      `Not enough evidence for a signal: ${theme.length} matching round(s) in ${formatDateRange(from, to)} ` +
        `(filter: ${describeFilter(d.filter)}); a market signal needs at least ${MIN_SIGNAL_ROUNDS}. ` +
        `${all.length} round(s) in the log for the window in total. Don't widen the filter just to pass: wait for more evidence.`,
    );
  }
  const items = theme.map((row) => ({ row, money: moneyOf(row) }));
  const currencies = [...new Set(items.map((i) => i.money.currency))];
  if (currencies.length > 1 && !fx) {
    throw new DataRuleError(
      `The theme's rounds use ${currencies.join(", ")}: the total and the ranking need an FX file data/fx/<rate-date>.json ` +
        `dated inside the window (base USD, official rates for the window's last business day).`,
    );
  }
  const usedFx = currencies.length > 1 ? fx : undefined;
  const total = computeTotal(items.map((i) => i.money), usedFx);
  const examples = rankByAmount(items, usedFx).slice(0, SIGNAL_TOP_EXAMPLES);
  const count = theme.length;
  const previousCount = previousTheme.length;
  return {
    window: { from, to, days: previous.days },
    previous,
    theme,
    all,
    previousTheme,
    count,
    allRounds: all.length,
    previousCount,
    comparison: previousCount < MIN_COMPARISON_ROUNDS ? "none" : previousCount < MIN_PERCENT_BASE ? "counts" : "percent",
    change: previousCount >= MIN_PERCENT_BASE ? Math.round(((count - previousCount) / previousCount) * 100) : null,
    share: Math.round((count / all.length) * 100),
    total,
    examples,
    fx: usedFx,
  };
};

/** "−40%" / "+67%" / "0%" for running text (stat tiles show the absolute value with "more" / "fewer"). */
const signedPercent = (n: number) => (n > 0 ? `+${n}%` : n < 0 ? `−${Math.abs(n)}%` : "0%");

/** Placeholder values; {{change}} only exists for a % comparison, {{previous}} only when there is a comparison. */
export const placeholderValues = (s: SignalStats): Record<string, string> => ({
  count: String(s.count),
  total: s.total.text,
  share: `${s.share}%`,
  allRounds: String(s.allRounds),
  ...(s.comparison !== "none" ? { previous: String(s.previousCount) } : {}),
  ...(s.change !== null ? { change: signedPercent(s.change) } : {}),
});

/** Rejects {{change}} / {{previous}} when the comparison rules don't allow them. */
export const checkComparisonPlaceholders = (s: SignalStats, texts: Record<string, string | undefined>) => {
  for (const [where, t] of Object.entries(texts)) {
    if (!t) continue;
    if (/\{\{\s*change\s*\}\}/.test(t) && s.change === null) {
      throw new DataRuleError(
        `${where} uses {{change}}, but the previous period had ${s.previousCount} matching round(s): a % change needs at least ${MIN_PERCENT_BASE}. ` +
          (s.comparison === "counts" ? "Write {{count}} vs {{previous}} instead." : "There is no comparison: describe the current period only."),
      );
    }
    if (/\{\{\s*previous\s*\}\}/.test(t) && s.comparison === "none") {
      throw new DataRuleError(`${where} uses {{previous}}, but the previous period had ${s.previousCount} matching round(s): a comparison needs at least ${MIN_COMPARISON_ROUNDS}. Describe the current period only.`);
    }
  }
};

/** Direction words must match the comparison: "more" only when matching rounds rose, never without a comparison. */
export const checkSignalWording = (s: SignalStats, texts: Record<string, string | undefined>) => {
  const up = s.comparison !== "none" && s.count > s.previousCount;
  const down = s.comparison !== "none" && s.count < s.previousCount;
  for (const [where, t] of Object.entries(texts)) {
    if (!t) continue;
    const u = t.match(SIGNAL_WORDING.up);
    const dn = t.match(SIGNAL_WORDING.down);
    const said =
      s.comparison === "none"
        ? `the previous period had only ${s.previousCount} matching round(s), too few to compare (minimum ${MIN_COMPARISON_ROUNDS})`
        : `${s.count} matching rounds vs ${s.previousCount} in the previous period`;
    if (u && !up) throw new DataRuleError(`${where} says "${u[0]}", but matching rounds didn't rise (${said}). Match the wording to the data.`);
    if (dn && !down) throw new DataRuleError(`${where} says "${dn[0]}", but matching rounds didn't fall (${said}). Match the wording to the data.`);
  }
};

const rangeTag = (from: string, to: string) => `${formatDateRange(from, to)} · T&VR funding log`;

/** The 2–4 stat tiles: rounds, total, change, then share (or the external stat). */
export const statTiles = (s: SignalStats, d: MarketSignalData): StatTileProps[] => {
  const tag = rangeTag(s.window.from, s.window.to);
  const prevTag = `vs ${formatDateRange(s.previous.from, s.previous.to)}`;
  const tiles: StatTileProps[] = [
    { value: s.count, kind: "count", label: "rounds matching the theme", tag },
    {
      value: s.total.money.amount,
      kind: "money",
      currency: s.total.money.currency,
      label: s.total.approx ? "raised in these rounds (approx., in USD)" : "raised in these rounds",
      tag,
    },
  ];
  // Comparison tile: % from a base of 10, "9 vs 3" from a base of 3, nothing below that.
  if (s.comparison === "percent") {
    tiles.push({
      value: Math.abs(s.change!),
      kind: "percent",
      label: s.change! > 0 ? "more matching rounds than the period before" : s.change! < 0 ? "fewer matching rounds than the period before" : "change vs the period before",
      tag: prevTag,
    });
  } else if (s.comparison === "counts") {
    tiles.push({ value: s.count, kind: "versus", versus: s.previousCount, label: "matching rounds, this period vs the period before", tag: prevTag });
  }
  const share: StatTileProps = { value: s.share, kind: "percent", label: "of all rounds we covered in the period", tag };
  // Last tile: the external stat (if any) replaces the share; without a comparison tile there's room for both.
  if (d.externalStat) {
    const x = d.externalStat;
    const xTag = `${x.asOf} · ${d.sources[x.source].name}`;
    if (xTag.length > TAG_MAX) throw new DataRuleError(`External stat tag "${xTag}" is over ${TAG_MAX} characters: shorten the source name.`);
    if (s.comparison === "none") tiles.push(share);
    tiles.push({ value: x.value, kind: x.kind, ...(x.currency ? { currency: x.currency } : {}), ...(x.unit ? { unit: x.unit } : {}), label: x.label, tag: xTag });
  } else {
    tiles.push(share);
  }
  return tiles;
};

const fxText = (fx?: Fx) => (fx ? `FX: ${fx.source}, ${formatDate(fx.rateDate)}` : undefined);

/** ", up from 3 in the previous 91 days" etc. for the statement body; empty without a comparison. */
const comparisonText = (s: SignalStats) => {
  if (s.comparison === "none") return "";
  const p = `the previous ${s.previous.days} days`;
  if (s.count > s.previousCount) return `, up from ${s.previousCount} in ${p}`;
  if (s.count < s.previousCount) return `, down from ${s.previousCount} in ${p}`;
  return `, the same as in ${p}`;
};

/** The caption's comparison sentence: % from a base of 10, counts from 3, nothing below that. */
const comparisonSentence = (s: SignalStats) => {
  const prev = `the previous ${s.previous.days} days (${formatDateRange(s.previous.from, s.previous.to)})`;
  if (s.comparison === "none") return null;
  if (s.comparison === "counts") return `That compares with ${s.previousCount} in ${prev}.`;
  return `Matching rounds in ${prev}: ${s.previousCount} (${signedPercent(s.change!)}).`;
};

const tally = (keys: string[], label: (k: string) => string) =>
  [...keys.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1] || label(a[0]).localeCompare(label(b[0])))
    .map(([k, n]) => `${label(k)} ${n}`)
    .join(", ");

/**
 * Computed summary facts printed by the build for whoever writes the copy and the analysis.
 * Every claim in the analysis that refers to our data must match these.
 */
export const signalAnalysisFacts = (s: SignalStats): string[] => {
  const cmp =
    s.comparison === "none"
      ? `NO comparison: the previous period had ${s.previousCount} matching round(s) (minimum ${MIN_COMPARISON_ROUNDS}); don't claim more / fewer / rising / cooling.`
      : s.comparison === "counts"
        ? `Comparison as counts only (base under ${MIN_PERCENT_BASE}): ${s.count} vs ${s.previousCount} → ${s.count > s.previousCount ? "UP" : s.count < s.previousCount ? "DOWN" : "FLAT"}; no % change.`
        : `Change: ${signedPercent(s.change!)} (${s.count} vs ${s.previousCount}) → ${s.change! > 0 ? "UP" : s.change! < 0 ? "DOWN" : "FLAT"}.`;
  return [
    `Matching rounds: ${s.count} of ${s.allRounds} covered in the window (${s.share}%), totalling ${s.total.text}.`,
    cmp,
    `By primary sector: ${tally(s.theme.map(primarySector), sectorLabel)}.`,
    `By region: ${tally(s.theme.map((r) => r.region), regionLabel)}.`,
    `By stage: ${tally(s.theme.map((r) => r.stage), stageLabel)}.`,
    `Largest: ${s.examples.slice(0, 3).map(({ row, money }) => `${row.company} ${formatMoney(money)}`).join("; ")}.`,
  ];
};

/** The hero must say the figures are our coverage, in the headline or the highlight. */
export const checkHeroCoverage = (headline: string, highlight: string) => {
  if (!HERO_COVERAGE.test(headline) && !HERO_COVERAGE.test(highlight)) {
    throw new DataRuleError(
      `The hero slide must say these are rounds we track: put "rounds we track" (or "our coverage") in copy.headline or copy.highlight, or leave copy.highlight out to get "In rounds we track · <window>". Got headline "${headline}", highlight "${highlight}".`,
    );
  }
};

export const buildMarketSignal = (d: MarketSignalData, rows: readonly LogRow[], o: { fx?: Fx; fxSourceUrl?: string } = {}): BuiltStory & { stats: SignalStats } => {
  const postDate = postDateOf(d);
  const postId = postIdFor(d);
  const s = computeSignal(rows, d, postDate, o.fx);
  const values = placeholderValues(s);
  const fill = (t: string, where: string) => fillPlaceholders(t, values, where);

  checkComparisonPlaceholders(s, { "copy.headline": d.copy.headline, "copy.statement": d.copy.statement, "copy.highlight": d.copy.highlight, "copy.statsHeadline": d.copy.statsHeadline, "analysis.headline": d.analysis.headline, "analysis.body": d.analysis.body });
  const headline = fill(d.copy.headline, "copy.headline");
  const statement = fill(d.copy.statement, "copy.statement");
  const highlight = d.copy.highlight ? fill(d.copy.highlight, "copy.highlight") : `In rounds we track · ${formatDateRange(s.window.from, s.window.to)}`;
  checkSignalWording(s, { "copy.headline": headline, "copy.statement": statement, "copy.highlight": d.copy.highlight, "copy.statsHeadline": d.copy.statsHeadline, "analysis.headline": d.analysis.headline });
  checkHeroCoverage(headline, highlight);
  const analysis = { headline: fill(d.analysis.headline, "analysis.headline"), body: fill(d.analysis.body, "analysis.body") };

  const range = formatDateRange(s.window.from, s.window.to);
  const statementBody = `Among rounds covered by Tech & Venture Radar: ${s.count} of ${s.allRounds} in ${range}${comparisonText(s)}.`;
  const external = d.externalStat ? d.sources[d.externalStat.source] : undefined;
  const fxNote = fxText(s.fx);

  const slides: Slide[] = [
    { template: "DarkHero", props: { label: LABEL, headline, highlight } },
    { template: "DarkStatement", props: { headline: statement, body: statementBody } },
    {
      template: "LightStatGrid",
      props: {
        label: "Key numbers",
        ...(d.copy.statsHeadline ? { headline: fill(d.copy.statsHeadline, "copy.statsHeadline") } : {}),
        stats: statTiles(s, d),
        source: coverageSourceLine(s.comparison === "none" ? s.window.from : s.previous.from, s.window.to, [external ? `Also: ${external.name}` : null, fxNote].filter(Boolean).join(". ") || undefined),
      },
    },
    {
      template: "LightRanking",
      props: {
        label: LABEL,
        headline: "[[Largest {{count}}]] rounds in the theme",
        items: s.examples.map(({ row, money }) => ({
          company: row.company,
          money,
          descriptor: `${stageLabel(row.stage)} · ${sectorLabel(primarySector(row))} · ${regionLabel(row.region)} · ${formatDate(row.announced_date).replace(/^\d+ /, "")}`,
        })),
        ...(s.fx ? { fx: s.fx } : {}),
        source: coverageSourceLine(s.window.from, s.window.to, fxNote),
      },
    },
    {
      template: "LightText",
      props: {
        label: "Analysis",
        kind: "analysis",
        headline: analysis.headline,
        body: analysis.body,
        source: `Tech & Venture Radar analysis; figures ${COVERAGE_PHRASE}`,
      },
    },
    {
      template: "Outro",
      props: { tagline: SIGNAL_OUTRO_TAGLINE, sourcesSummary: `${s.count} funding alerts in our log${external ? `; ${external.name}` : ""} (see caption)` },
    },
  ];

  // --- Caption ---------------------------------------------------------------------
  const largest = s.examples.slice(0, 3).map(({ row, money }) => `${row.company} (${formatMoney(money)}, ${stageLabel(row.stage)})`);
  const x = d.externalStat;
  const facts = [
    `Among rounds covered by Tech & Venture Radar, ${s.count} of ${s.allRounds} announced ${range} matched ${d.theme.title}, totalling ${s.total.text}.`,
    comparisonSentence(s),
    `The largest were ${listJoin(largest)}.`,
    x && external ? `Separately, ${external.name} reports ${formatStat(x)} ${x.label} (${x.asOf}).` : null,
    `Theme filter: ${describeFilter(d.filter)}.`,
    s.fx ? `FX (total and ranking): ${s.fx.source}, ${formatDate(s.fx.rateDate)}.` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const sectorKeys = d.filter.sectors ?? [...new Set(s.theme.map(primarySector))];
  const regionKeys = d.filter.regions ?? [...new Set(s.theme.map((r) => r.region))];
  const hashtags = pickHashtags({
    ordered: [
      ...SIGNAL_HASHTAGS.core,
      ...sectorKeys.slice(0, 3).map((k) => (k in SECTORS ? SECTORS[k as Sector].hashtags[0] : null)),
      ...regionKeys.map((k) => (k in REGIONS ? REGIONS[k as Region].hashtags[0] : null)),
    ],
    general: SIGNAL_HASHTAGS.general,
    min: SIGNAL_HASHTAGS.min,
    max: SIGNAL_HASHTAGS.max,
  });
  const caption = assembleCaption({
    headline,
    paragraphs: [facts, `Our read: ${analysis.body}`],
    sourceNames: [
      "Tech & Venture Radar funding log",
      ...s.theme.map(sourceNameOf),
      ...d.sources.map((src) => src.name),
      ...(s.fx ? [`FX: ${s.fx.source}`] : []),
    ],
    hashtags,
    fix: {
      short: "Add to the analysis body.",
      long: "Shorten the analysis body or the theme title (the facts paragraph is computed).",
    },
  });

  assertCleanCopy(
    {
      "copy.headline": headline,
      "copy.statement": statement,
      "copy.highlight": d.copy.highlight,
      "copy.statsHeadline": d.copy.statsHeadline,
      "analysis.headline": analysis.headline,
      "analysis.body": analysis.body,
      caption: caption.text,
    },
    "Copy guard",
  );
  assertCoverageNotes(slides, caption.text);

  const sources = [
    ...new Map(s.theme.map((r) => [r.source_url, { name: sourceNameOf(r), url: r.source_url, date: r.announced_date }])).values(),
    ...d.sources,
    ...(s.fx && o.fxSourceUrl ? [{ name: s.fx.source, url: o.fxSourceUrl, date: s.fx.rateDate }] : []),
  ];
  return { ...storyPost({ postId, postDate, formatId: SIGNAL_FORMAT_ID, caption, sources, slides }), stats: s };
};
