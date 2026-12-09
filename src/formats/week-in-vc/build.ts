/**
 * THE WEEK IN VC: a weekly recap built ONLY from funding-log rows announced in
 * one Mon–Sun week (already verified alerts). No new research.
 *
 *   DarkHero      label "The Week in VC", "{{count}} rounds worth {{total}}"
 *   LightRanking  top 5 by USD amount (original amounts shown)
 *   LightText     "Sector watch": computed counts by sector and region (optional)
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
import { pickHashtags } from "../../lib/hashtags";
import { formatMoney, type Money } from "../../lib/money";
import { computeTotal, rankByAmount, type Fx } from "../../lib/totals";
import { CAPTION_WORDS, listJoin } from "../funding-alert/caption";
import { wordCount } from "../funding-alert/schema";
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

export type BuildWeekInput = {
  monday: string;
  rows: LogRow[];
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
  const outroSources = `${rows.length} company and investor announcements (see caption)${fx ? `; FX: ${fx.source}` : ""}`;
  slides.push({ template: "Outro", props: { sourcesSummary: outroSources.length <= 120 ? outroSources : "see caption" } });

  // --- Caption ---------------------------------------------------------------------
  const largest = top
    .slice(0, 3)
    .map(({ row }) => `${row.company} (${formatMoney(moneyOf(row))}, ${stageLabel(row.stage)})`);
  // Rounds outside the top 5 are named here, so every Sector watch count can be checked.
  const others = stats.ranked
    .slice(TOP_N)
    .map(({ row }) => `${row.company} (${formatMoney(moneyOf(row))}, ${sectorLabel(primarySector(row))}, ${regionLabel(row.region)})`);
  const facts = [
    `We tracked ${stats.count} verified funding rounds announced ${range}, totalling ${stats.total.text}.`,
    `The largest were ${listJoin(largest)}.`,
    others.length ? `Also tracked: ${listJoin(others)}.` : null,
    `By primary sector: ${sectorSummary(stats.sectors)}. By region: ${regionText}.`,
    fx ? `USD conversion (ranking and total only): ${fx.source}, ${formatDate(fx.rateDate)}.` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const paragraphs = [facts, input.note?.analysis ? `Our read: ${input.note.analysis.body.trim()}` : null].filter(
    (p): p is string => Boolean(p),
  );
  const mainText = paragraphs.join("\n\n");
  const words = wordCount(mainText);
  if (words < CAPTION_WORDS.min || words > CAPTION_WORDS.max) {
    throw new WeekDataError(
      `Caption main text has ${words} words; it must be ${CAPTION_WORDS.min}–${CAPTION_WORDS.max}. ` +
        (words < CAPTION_WORDS.min ? "Add an analysis in the weekly note." : "Shorten the weekly note analysis.") +
        `\n--- main text ---\n${mainText}`,
    );
  }
  const sourceNames = [...new Set(rows.map(sourceNameOf))];
  const hashtags = pickHashtags({
    ordered: [
      ...FUNDING_HASHTAGS.core,
      "#VentureCapital",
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
    ...new Map(rows.map((r) => [r.source_url, { name: sourceNameOf(r), url: r.source_url, date: r.announced_date }])).values(),
    ...(fx && input.fxSourceUrl ? [{ name: fx.source, url: input.fxSourceUrl, date: fx.rateDate }] : []),
  ];
  const post = validatePost({ id: postId, date: postDate, format: WEEK_FORMAT_ID, caption: captionText, sources, slides });
  return { postId, postDate, post, caption: { text: captionText, words, hashtags } };
};
