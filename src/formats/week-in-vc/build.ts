/**
 * THE WEEK IN VC: a weekly recap built ONLY from funding-log rows announced in
 * one Mon–Sun week (already verified alerts). No new research.
 *
 *   DarkHero      label "The Week in VC", "{{count}} rounds worth {{total}}"
 *   LightRanking  top 5 by USD amount (original amounts shown)
 *   LightText     "Sector watch": computed counts by sector and region (optional)
 *   LightFundList "New funds this week": fund-log rows announced in the week (only when
 *                 there is at least one; firm, fund, size + size type; no ranking, no total)
 *   LightText     "Analysis" (only with a weekly note analysis)
 *   Outro
 *
 * Mixed currencies are ranked and totalled in USD via the week's FX file;
 * the total is "approx. USD …". Fewer than 3 rounds → error, no thin post.
 */

import { FUNDING_HASHTAGS, REGIONS, STAGES, type Region, type Stage } from "../../config/funding";
import { SECTORS, type Sector } from "../../config/sectors";
import { validatePost, type Post, type Slide } from "../../carousel/schema";
import { assertCleanCopy } from "../../lib/copyGuard";
import { assertNoTypedFigures } from "../../lib/placeholders";
import { addDays, formatDate, formatDateRange, weekday } from "../../lib/dates";
import { sourceNameOf, type LogRow } from "../../lib/fundingLog";
import type { FundLogRow } from "../../lib/fundLog";
import { SIZE_TYPES, type SizeType } from "../../config/funds";
import { pickHashtags } from "../../lib/hashtags";
import { formatMoney, type Money } from "../../lib/money";
import { computeTotal, rankByAmount, type Fx } from "../../lib/totals";
import { CAPTION_WORDS } from "../../lib/caption";
import { listJoin, listWithOthers, wordCount } from "../../lib/text";
import type { WeekNote } from "./schema";

export const WEEK_FORMAT_ID = "week-in-vc";
export const MIN_ROUNDS = 3;
const TOP_N = 5;
const LABEL = "The Week in VC";

export class WeekDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WeekDataError";
  }
}

export const weekOf = (monday: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(monday) || Number.isNaN(Date.parse(monday))) {
    throw new WeekDataError(`"${monday}" is not a YYYY-MM-DD date.`);
  }
  if (weekday(monday) !== 0) throw new WeekDataError(`${monday} is not a Monday. Pass the Monday that starts the week.`);
  return { monday, sunday: addDays(monday, 6) };
};

/** Log rows announced in the week (rendered or published). */
export const rowsInWeek = (rows: LogRow[], monday: string) => {
  const { sunday } = weekOf(monday);
  return rows.filter((r) => r.announced_date >= monday && r.announced_date <= sunday);
};

const moneyOf = (r: LogRow): Money => ({ amount: Number(r.amount), currency: r.currency });
const stageLabel = (s: string) => (s in STAGES ? STAGES[s as Stage].label : s);
const splitList = (s: string) => s.split(";").map((x) => x.trim()).filter(Boolean);

/** Counts, most frequent first, ties alphabetical by label. */
const countBy = (keys: string[], label: (k: string) => string) => {
  const m = new Map<string, number>();
  for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
  return [...m.entries()]
    .map(([key, n]) => ({ key, label: label(key), n }))
    .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
};

/** Canonical labels from config: the only place sector/region wording comes from. */
export const sectorLabel = (k: string) => (k in SECTORS ? SECTORS[k as Sector].label : k);
export const regionLabel = (k: string) => (k in REGIONS ? (REGIONS[k as Region].label ?? "Other") : k);

/**
 * Primary sector = the first tag in the alert's tags.sector (log column `sectors`).
 * Every sector figure in the recap (ranking rows, Sector watch, caption, hashtags)
 * uses it, so each count can be checked against the rows a reader sees.
 */
export const primarySector = (r: LogRow): string => splitList(r.sectors)[0] ?? "";

/** Short description of the sector counts, e.g. "AI 2; 4 other sectors with 1 each". */
const sectorSummary = (sectors: { label: string; n: number }[]) => {
  const multi = sectors.filter((s) => s.n >= 2).slice(0, 4);
  const rest = sectors.length - multi.length;
  const restRounds = sectors.slice(multi.length).reduce((a, s) => a + s.n, 0);
  const parts = multi.map((s) => `${s.label} ${s.n}`);
  if (rest > 0) {
    const allSingles = sectors.slice(multi.length).every((s) => s.n === 1);
    parts.push(
      allSingles
        ? `${rest}${multi.length ? " other" : ""} ${rest === 1 ? "sector" : "sectors"} with 1 round each`
        : `${rest} other sectors with ${restRounds} rounds`,
    );
  }
  return parts.join("; ");
};

export type WeekStats = ReturnType<typeof weekStats>;

export const weekStats = (rows: LogRow[], fx?: Fx) => {
  const items = rows.map((r) => ({ row: r, money: moneyOf(r) }));
  const ranked = rankByAmount(items, fx);
  const total = computeTotal(items.map((i) => i.money), fx);
  const sectors = countBy(rows.map(primarySector), sectorLabel);
  const regions = countBy(rows.map((r) => r.region), regionLabel);
  return { count: rows.length, ranked, total, sectors, regions };
};

/** Fund-log rows announced in the week, oldest first (then by firm). */
export const fundsInWeek = (rows: FundLogRow[], monday: string) => {
  const { sunday } = weekOf(monday);
  return rows
    .filter((r) => r.announced_date >= monday && r.announced_date <= sunday)
    .sort((a, b) => a.announced_date.localeCompare(b.announced_date) || a.firm.localeCompare(b.firm));
};

export const MAX_FUND_PAGES = 2;
const FUNDS_PER_PAGE = 5;
const sizeTypeLabel = (t: string) => (t in SIZE_TYPES ? SIZE_TYPES[t as SizeType].label : t);
const fundMoney = (r: FundLogRow): Money | undefined => (r.size ? { amount: Number(r.size), currency: r.currency } : undefined);
/**
 * Caption line for the funds slide. The recap caption is already close to the
 * 100-word limit, so it names the firms only (sizes and size types are on the
 * slide); if that still doesn't fit, just the count.
 */
const fundsCaptionLine = (funds: FundLogRow[], short: boolean) =>
  short
    ? `New funds: ${funds.length} fund ${funds.length === 1 ? "announcement" : "announcements"} (see slide).`
    : `New funds from ${listWithOthers([...new Set(funds.map((f) => f.firm))])} (see slide).`;

export type BuildWeekInput = {
  monday: string;
  rows: LogRow[];
  /** Fund-log rows (any week; filtered here). Optional: no rows → no funds slide. */
  funds?: FundLogRow[];
  fx?: Fx;
  fxSourceUrl?: string;
  note?: WeekNote;
  sample?: boolean;
};

export type BuiltWeekInVc = { postId: string; postDate: string; post: Post; caption: { text: string; words: number; hashtags: string[] } };

export const buildWeekInVc = (input: BuildWeekInput): BuiltWeekInVc => {
  const { monday, sunday } = weekOf(input.monday);
  const hint = "Counts, amounts and shares come from the funding log; keep the analysis qualitative.";
  if (input.note?.analysis) {
    assertNoTypedFigures(input.note.analysis.headline, "analysis.headline", hint);
    assertNoTypedFigures(input.note.analysis.body, "analysis.body", hint);
  }
  const rows = rowsInWeek(input.rows, monday);
  if (rows.length < MIN_ROUNDS) {
    throw new WeekDataError(
      `Only ${rows.length} round(s) in the funding log for ${monday}…${sunday}; THE WEEK IN VC needs at least ${MIN_ROUNDS}. ` +
        "Skip this week rather than publish a thin post.",
    );
  }
  const currencies = [...new Set(rows.map((r) => r.currency))];
  if (currencies.length > 1 && !input.fx) {
    throw new WeekDataError(
      `Rounds this week use ${currencies.join(", ")}: ranking and the total need an FX file data/fx/<rate-date>.json ` +
        "(base USD, official rates for the last business day of the week).",
    );
  }
  const fx = currencies.length > 1 ? input.fx : undefined;
  const stats = weekStats(rows, fx);
  const range = formatDateRange(monday, sunday);
  const top = stats.ranked.slice(0, TOP_N);

  const headline = `This week: [[${stats.count} rounds]] totalling ${stats.total.text}`;
  const fxNote = fx ? ` FX: ${fx.source}, ${formatDate(fx.rateDate).replace(/ /g, " ")}.` : "";

  const slides: Slide[] = [
    { template: "DarkHero", props: { label: LABEL, headline, highlight: range } },
    {
      template: "LightRanking",
      props: {
        label: LABEL,
        headline: "[[Top {{count}}]] rounds by size",
        items: top.map(({ row }) => ({
          company: row.company,
          money: moneyOf(row),
          descriptor: `${stageLabel(row.stage)} · ${sectorLabel(primarySector(row))} · ${regionLabel(row.region)}`,
        })),
        ...(fx ? { fx } : {}),
        source: `Tech & Venture Radar funding alerts, ${range} (sources in caption).${fxNote}`.trim(),
      },
    },
  ];

  const topSector = stats.sectors[0];
  const tied = stats.sectors.filter((s) => s.n === topSector.n);
  const sectorHeadline =
    topSector.n === 1
      ? `[[${stats.sectors.length} sectors]] across ${stats.count} rounds`
      : tied.length === 1
        ? `[[${topSector.label}]] led with ${topSector.n} of ${stats.count} rounds`
        : tied.length <= 3
          ? `[[${listJoin(tied.map((t) => t.label))}]] led with ${topSector.n} rounds each`
          : `[[${tied.length} sectors]] tied with ${topSector.n} rounds each`;
  const regionText = stats.regions.map((r) => `${r.label} ${r.n}`).join(", ");
  if (input.note?.sectorWatch !== false) {
    slides.push({
      template: "LightText",
      props: {
        label: "Sector watch",
        kind: "context",
        headline: sectorHeadline,
        body: `By primary sector: ${sectorSummary(stats.sectors)}. By region: ${regionText}.`,
        source: `Tech & Venture Radar funding log, ${range}`,
      },
    });
  }
  // New funds: only fund-log rows announced this week; shown in date order, never ranked or totalled.
  const funds = fundsInWeek(input.funds ?? [], monday);
  const fundPages = Math.ceil(funds.length / FUNDS_PER_PAGE);
  if (fundPages > MAX_FUND_PAGES) {
    throw new WeekDataError(`${funds.length} fund announcements this week; the funds slides show at most ${MAX_FUND_PAGES * FUNDS_PER_PAGE}.`);
  }
  for (let p = 0; p < fundPages; p++) {
    const page = funds.slice(p * FUNDS_PER_PAGE, (p + 1) * FUNDS_PER_PAGE);
    slides.push({
      template: "LightFundList",
      props: {
        label: `New funds this week${fundPages > 1 ? ` · ${p + 1}/${fundPages}` : ""}`,
        headline: `[[${funds.length} ${funds.length === 1 ? "fund" : "funds"}]] announced`,
        funds: page.map((r) => ({
          firm: r.firm,
          fund: r.fund,
          sizeType: sizeTypeLabel(r.size_type),
          ...(fundMoney(r) ? { money: fundMoney(r) } : {}),
        })),
        source: `Tech & Venture Radar fund log, ${range} (sources in caption)`,
      },
    });
  }
  if (input.note?.analysis) {
    slides.push({
      template: "LightText",
      props: {
        label: "Analysis",
        kind: "analysis",
        headline: input.note.analysis.headline,
        body: input.note.analysis.body,
        source: `Tech & Venture Radar analysis of funding alerts, ${range}`,
      },
    });
  }
  const outroSources = funds.length
    ? `${rows.length + funds.length} company, investor and fund announcements (see caption)${fx ? `; FX: ${fx.source}` : ""}`
    : `${rows.length} company and investor announcements (see caption)${fx ? `; FX: ${fx.source}` : ""}`;
  slides.push({ template: "Outro", props: { sourcesSummary: outroSources.length <= 120 ? outroSources : "see caption" } });

  // --- Caption ---------------------------------------------------------------------
  const largest = top
    .slice(0, 3)
    .map(({ row }) => `${row.company} (${formatMoney(moneyOf(row))}, ${stageLabel(row.stage)})`);
  // Rounds outside the top 5 are named here, so every Sector watch count can be checked.
  const others = stats.ranked
    .slice(TOP_N)
    .map(({ row }) => `${row.company} (${formatMoney(moneyOf(row))}, ${sectorLabel(primarySector(row))}, ${regionLabel(row.region)})`);
  const factsText = (shortFunds: boolean) => [
    `We tracked ${stats.count} verified funding rounds announced ${range}, totalling ${stats.total.text}.`,
    `The largest were ${listJoin(largest)}.`,
    others.length ? `Also tracked: ${listJoin(others)}.` : null,
    `By primary sector: ${sectorSummary(stats.sectors)}. By region: ${regionText}.`,
    funds.length ? fundsCaptionLine(funds, shortFunds) : null,
    fx ? `USD conversion (ranking and total only): ${fx.source}, ${formatDate(fx.rateDate)}.` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const analysisPara = input.note?.analysis ? `Our read: ${input.note.analysis.body.trim()}` : null;
  const mainFor = (shortFunds: boolean) => [factsText(shortFunds), analysisPara].filter((p): p is string => Boolean(p)).join("\n\n");
  const mainText = wordCount(mainFor(false)) <= CAPTION_WORDS.max ? mainFor(false) : mainFor(true);
  const words = wordCount(mainText);
  if (words < CAPTION_WORDS.min || words > CAPTION_WORDS.max) {
    throw new WeekDataError(
      `Caption main text has ${words} words; it must be ${CAPTION_WORDS.min}–${CAPTION_WORDS.max}. ` +
        (words < CAPTION_WORDS.min ? "Add an analysis in the weekly note." : "Shorten the weekly note analysis.") +
        `\n--- main text ---\n${mainText}`,
    );
  }
  const sourceNames = [...new Set([...rows.map(sourceNameOf), ...funds.map((f) => f.source_name)])];
  const hashtags = pickHashtags({
    ordered: [
      ...FUNDING_HASHTAGS.core,
      "#VentureCapital",
      ...(funds.length ? ["#NewFund"] : []),
      // Same primary sectors as the slides, most frequent first.
      ...stats.sectors.slice(0, 3).map((s) => (s.key in SECTORS ? SECTORS[s.key as Sector].hashtags[0] : null)),
      ...stats.regions.map((r) => (r.key in REGIONS ? REGIONS[r.key as Region].hashtags[0] : null)),
    ],
    general: FUNDING_HASHTAGS.general,
    min: FUNDING_HASHTAGS.min,
    max: FUNDING_HASHTAGS.max,
  });
  const captionText =
    [
      headline.replace(/\[\[|\]\]/g, ""),
      mainText,
      `Sources: ${sourceNames.join("; ")}${fx ? `; FX: ${fx.source}` : ""}`,
      hashtags.join(" "),
    ].join("\n\n") + "\n";

  assertCleanCopy(
    {
      "analysis.headline": input.note?.analysis?.headline,
      "analysis.body": input.note?.analysis?.body,
      caption: captionText,
    },
    "Copy guard",
  );

  const postId = input.sample ? `sample-${WEEK_FORMAT_ID}-${monday}` : `${monday}-${WEEK_FORMAT_ID}`;
  const postDate = addDays(sunday, 1);
  const sources = [
    ...new Map(
      [...rows.map((r) => ({ name: sourceNameOf(r), url: r.source_url, date: r.announced_date })), ...funds.map((f) => ({ name: f.source_name, url: f.source_url, date: f.announced_date }))].map(
        (s) => [s.url, s],
      ),
    ).values(),
    ...(fx && input.fxSourceUrl ? [{ name: fx.source, url: input.fxSourceUrl, date: fx.rateDate }] : []),
  ];
  const post = validatePost({ id: postId, date: postDate, format: WEEK_FORMAT_ID, caption: captionText, sources, slides });
  return { postId, postDate, post, caption: { text: captionText, words, hashtags } };
};
