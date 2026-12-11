/**
 * INVESTOR WATCH: who is deploying capital, computed from the funding log
 * (rounds covered by Tech & Venture Radar, not the whole market) and the fund log.
 *
 *   DarkHero      label "Investor watch", "Most active investors in [[November 2026]]"
 *   LightRanking  top investors by rounds backed (led and participated shown separately)
 *   LightText     "Where the top N invested": primary-sector and region mix of the rounds
 *                 the ranked investors backed (always "the top N investors", never "they")
 *   LightFundList "New funds" (only when the fund log has funds announced in the period)
 *   LightText     "Analysis" (only with a note analysis)
 *   Outro
 *
 * Investor names go through data/investor-aliases.json before any count.
 * Only investors with at least 2 rounds in the period are ranked; fewer than 10
 * rounds in the period (after the focus filter) → no post.
 */

import { REGIONS, type Region } from "../../config/funding";
import { SIZE_TYPES, type SizeType } from "../../config/funds";
import { MIN_INVESTOR_ROUNDS, MIN_WATCH_ROUNDS, WATCH_HASHTAGS, WATCH_OUTRO_TAGLINE, WATCH_TOP_N } from "../../config/investorWatch";
import { SECTORS, type Sector } from "../../config/sectors";
import type { Slide } from "../../carousel/schema";
import { assembleCaption, CAPTION_WORDS } from "../../lib/caption";
import { assertCleanCopy } from "../../lib/copyGuard";
import { assertCoverageNotes, assertCovered, COVERAGE_PHRASE, coverageSourceLine, fundCoverageSourceLine } from "../../lib/coverage";
import { addDays } from "../../lib/dates";
import { sourceNameOf, type LogRow } from "../../lib/fundingLog";
import type { FundLogRow } from "../../lib/fundLog";
import { pickHashtags } from "../../lib/hashtags";
import { investorActivity, type Aliases, type InvestorActivity } from "../../lib/investors";
import type { Money } from "../../lib/money";
import { matchesFilter } from "../../lib/roundFilter";
import { storyPost, type BuiltStory } from "../../lib/story";
import { listJoin, listWithOthers, wordCount } from "../../lib/text";
import { WatchDataError, type Focus, type Period, type WatchNote } from "./schema";

export const WATCH_FORMAT_ID = "investor-watch";
const LABEL = "Investor watch";
const FUNDS_PER_PAGE = 5;
const MAX_FUND_PAGES = 2;

const splitList = (s: string) =>
  s
    .split(";")
    .map((x) => x.trim())
    .filter(Boolean);
const primarySector = (r: LogRow) => splitList(r.sectors)[0] ?? "";
const sectorLabel = (k: string) => (k in SECTORS ? SECTORS[k as Sector].label : k);
const regionLabel = (k: string) => (k in REGIONS ? (REGIONS[k as Region].label ?? "Other") : k);

const countBy = (keys: string[], label: (k: string) => string) => {
  const m = new Map<string, number>();
  for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
  return [...m.entries()].map(([key, n]) => ({ key, label: label(key), n })).sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
};

export const watchPostId = (period: Period, focus: Focus | null, postDate: string, sample: boolean) =>
  `${sample ? "sample" : postDate}-${WATCH_FORMAT_ID}-${period.id}${focus ? `-${focus.id}` : ""}`;

export type WatchStats = {
  rows: LogRow[];
  activity: InvestorActivity[];
  ranked: InvestorActivity[];
  /** Investors with 2+ rounds that didn't fit the top list. */
  notShown: InvestorActivity[];
  /** True when the first tie group alone was longer than the list (shown alphabetically). */
  tieCut: boolean;
  /** Rounds with no investor named in the log (nothing disclosed). */
  withoutInvestors: number;
  /** Distinct rounds backed by the ranked investors, and their mix. */
  rankedRounds: LogRow[];
  sectors: { key: string; label: string; n: number }[];
  regions: { key: string; label: string; n: number }[];
  funds: FundLogRow[];
};

/**
 * Ranked list: investors with at least 2 rounds, by rounds then rounds led.
 * Whole tie groups are kept together while they fit the top 5; when the first
 * group alone is longer, the first 5 by name are shown and `tieCut` says so.
 */
export const rankInvestors = (activity: readonly InvestorActivity[]) => {
  const eligible = activity.filter((a) => a.rounds.length >= MIN_INVESTOR_ROUNDS);
  const groups: InvestorActivity[][] = [];
  for (const a of eligible) {
    const last = groups.at(-1);
    if (last && last[0].rounds.length === a.rounds.length && last[0].led === a.led) last.push(a);
    else groups.push([a]);
  }
  const ranked: InvestorActivity[] = [];
  let tieCut = false;
  for (const g of groups) {
    if (ranked.length + g.length <= WATCH_TOP_N) ranked.push(...g);
    else {
      if (!ranked.length) {
        ranked.push(...g.slice(0, WATCH_TOP_N));
        tieCut = true;
      }
      break;
    }
  }
  return { ranked, notShown: eligible.filter((a) => !ranked.includes(a)), tieCut };
};

export const computeWatch = (o: {
  rows: readonly LogRow[];
  funds?: readonly FundLogRow[];
  period: Period;
  focus: Focus | null;
  postDate: string;
  aliases: Aliases;
}): WatchStats => {
  // Coverage start comes from the whole log (our first post); counts only from rows logged by the post date.
  assertCovered(o.rows, o.period.from, o.period.to, "the period");
  const logged = o.rows.filter((r) => r.date <= o.postDate);
  const rows = logged.filter((r) => r.announced_date >= o.period.from && r.announced_date <= o.period.to && (!o.focus || matchesFilter(r, o.focus.filter)));
  if (rows.length < MIN_WATCH_ROUNDS) {
    throw new WatchDataError(
      `Only ${rows.length} round(s) in the funding log for ${o.period.label}${o.focus ? ` (focus ${o.focus.label})` : ""}; ` +
        `an investor watch needs at least ${MIN_WATCH_ROUNDS}. Skip this period rather than publish a thin post.`,
    );
  }
  const activity = investorActivity(rows, o.aliases);
  const { ranked, notShown, tieCut } = rankInvestors(activity);
  if (!ranked.length) {
    throw new WatchDataError(
      `No investor appears in ${MIN_INVESTOR_ROUNDS} or more of the ${rows.length} rounds for ${o.period.label}: there is nothing to rank. Skip this period.`,
    );
  }
  const rankedRounds = [...new Set(ranked.flatMap((a) => a.rounds))];
  const fundRows = (o.funds ?? [])
    .filter((f) => f.date <= o.postDate && f.announced_date >= o.period.from && f.announced_date <= o.period.to)
    .filter((f) => {
      if (!o.focus) return true;
      if (o.focus.kind === "region") return splitList(f.regions).some((r) => r === o.focus!.id || r === "global");
      const sectors = splitList(f.sectors);
      return sectors.length === 0 || sectors.includes(o.focus.id);
    })
    .sort((a, b) => a.announced_date.localeCompare(b.announced_date) || a.firm.localeCompare(b.firm));
  if (fundRows.length > FUNDS_PER_PAGE * MAX_FUND_PAGES) {
    throw new WatchDataError(`${fundRows.length} fund announcements in the period; the funds slides show at most ${FUNDS_PER_PAGE * MAX_FUND_PAGES}.`);
  }
  return {
    rows,
    activity,
    ranked,
    notShown,
    tieCut,
    withoutInvestors: rows.filter((r) => !r.lead_investors.trim() && !r.investors.trim()).length,
    rankedRounds,
    sectors: countBy(rankedRounds.map(primarySector), sectorLabel),
    regions: countBy(rankedRounds.map((r) => r.region), regionLabel),
    funds: fundRows,
  };
};

/** "the top 4 investors" / "the top investor": who the mix slide and caption talk about. */
export const topPhrase = (n: number) => (n === 1 ? "the top investor" : `the top ${n} investors`);

const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

/**
 * Computed summary facts printed by the build for whoever writes the analysis note.
 * Every claim in the analysis that refers to our data must match these.
 */
export const watchAnalysisFacts = (s: WatchStats): string[] => {
  const led = s.ranked.reduce((n, a) => n + a.led, 0);
  const part = s.ranked.reduce((n, a) => n + a.participated, 0);
  const top = s.sectors[0];
  const reg = s.regions[0];
  const R = s.rankedRounds.length;
  return [
    `Rounds in the period: ${s.rows.length}; ${s.withoutInvestors} named no investors.`,
    `Ranked: ${topPhrase(s.ranked.length)} (2+ rounds each): ${s.ranked.map((a) => `${a.name} ${a.rounds.length} (led ${a.led}, participated ${a.participated})`).join("; ")}.`,
    `Ranked investors together: led ${led}, participated ${part} → they mostly ${led > part ? "LED" : led < part ? "PARTICIPATED (joined)" : "led and joined equally"} (${pct(led, led + part)}% led).`,
    `Distinct rounds backed by the ranked investors: ${R} of ${s.rows.length} (${pct(R, s.rows.length)}%).`,
    `Top primary sector of those rounds: ${top.label} ${top.n} of ${R} (${pct(top.n, R)}%)${s.sectors[1] ? `; next ${s.sectors[1].label} ${s.sectors[1].n}` : ""}.`,
    `Top region of those rounds: ${reg.label} ${reg.n} of ${R} (${pct(reg.n, R)}%)${s.regions[1] ? `; next ${s.regions[1].label} ${s.regions[1].n}` : ""}.`,
    `Investors with 2+ rounds not shown: ${s.notShown.length}. New funds in the period: ${s.funds.length}.`,
  ];
};

/** Analysis claims about leading vs joining must match the computed led vs participated totals. */
export const LED_WORDING = {
  mostlyJoined: /\b(rather than lead(ing)?|instead of lead(ing)?|(mostly|mainly|largely|often) (join(ing|ed)?|participat\w*|follow\w*)|rarely led|seldom led|not leading|followers?\b)/i,
  mostlyLed: /\b(rather than join(ing)?|instead of join(ing)?|(mostly|mainly|largely|often) (lead(ing)?|led)|took the lead|leading most)\b/i,
} as const;

export const checkLedWording = (s: WatchStats, texts: Record<string, string | undefined>) => {
  const led = s.ranked.reduce((n, a) => n + a.led, 0);
  const part = s.ranked.reduce((n, a) => n + a.participated, 0);
  for (const [where, t] of Object.entries(texts)) {
    if (!t) continue;
    const j = t.match(LED_WORDING.mostlyJoined);
    const l = t.match(LED_WORDING.mostlyLed);
    if (j && !(part > led)) throw new WatchDataError(`${where} says "${j[0]}", but the ranked investors led ${led} and participated in ${part} rounds: they didn't mostly join. Match the analysis to the computed numbers.`);
    if (l && !(led > part)) throw new WatchDataError(`${where} says "${l[0]}", but the ranked investors led ${led} and participated in ${part} rounds: they didn't mostly lead. Match the analysis to the computed numbers.`);
  }
};

const roundsText = (n: number) => `${n} ${n === 1 ? "round" : "rounds"}`;
const ledText = (a: InvestorActivity) => (a.led ? `${a.led} led` : "none led");
const mixText = (items: { label: string; n: number }[]) => {
  const multi = items.filter((s) => s.n >= 2);
  const singles = items.filter((s) => s.n === 1);
  const parts = multi.map((s) => `${s.label} ${s.n}`);
  if (singles.length) parts.push(singles.length <= 2 ? singles.map((s) => `${s.label} 1`).join(", ") : `${singles.length} others with 1 each`);
  return parts.join(", ");
};
const sizeTypeLabel = (t: string) => (t in SIZE_TYPES ? SIZE_TYPES[t as SizeType].label : t);
const fundMoney = (r: FundLogRow): Money | undefined => (r.size ? { amount: Number(r.size), currency: r.currency } : undefined);

export type BuildWatchInput = {
  period: Period;
  focus: Focus | null;
  rows: readonly LogRow[];
  funds?: readonly FundLogRow[];
  aliases: Aliases;
  note?: WatchNote;
  sample?: boolean;
  /** Default: the day after the period. */
  postDate?: string;
};

export const buildInvestorWatch = (input: BuildWatchInput): BuiltStory & { stats: WatchStats } => {
  const { period, focus } = input;
  const postDate = input.postDate ?? addDays(period.to, 1);
  if (postDate <= period.to) throw new WatchDataError(`The period ends ${period.to}: post an investor watch only after the period is over (post date ${postDate}).`);
  const postId = watchPostId(period, focus, postDate, Boolean(input.sample));
  const s = computeWatch({ rows: input.rows, funds: input.funds, period, focus, postDate, aliases: input.aliases });

  const focusPhrase = focus ? (focus.kind === "sector" ? `${focus.label} ` : "") : "";
  const wherePhrase = focus?.kind === "region" ? ` in ${focus.label}` : "";
  const headline = `Most active ${focusPhrase}investors${wherePhrase} in [[${period.label}]]`;
  const highlight = `Among ${s.rows.length} rounds we covered`;
  const source = coverageSourceLine(period.from, period.to);
  const top = s.sectors[0];
  const who = topPhrase(s.ranked.length);
  checkLedWording(s, { "analysis.headline": input.note?.analysis?.headline, "analysis.body": input.note?.analysis?.body });

  const slides: Slide[] = [
    { template: "DarkHero", props: { label: LABEL, headline, highlight } },
    {
      template: "LightRanking",
      props: {
        label: LABEL,
        headline: "[[Most active]] by rounds backed",
        items: s.ranked.map((a) => ({
          company: a.name,
          count: a.rounds.length,
          countUnit: "rounds" as const,
          descriptor: `Led ${a.led} · participated in ${a.participated} · ${countBy(a.rounds.map(primarySector), sectorLabel).slice(0, 2).map((x) => x.label).join(", ")}`,
        })),
        source,
      },
    },
    {
      template: "LightText",
      props: {
        label: s.ranked.length === 1 ? "Where the top investor invested" : `Where the top ${s.ranked.length} invested`,
        kind: "context",
        headline:
          s.sectors.length > 1 && top.n === s.sectors[1].n
            ? `[[${s.sectors.length} sectors]] across the ${s.rankedRounds.length} rounds backed by ${who}`
            : `[[${top.label}]] drew ${top.n} of the ${s.rankedRounds.length} rounds backed by ${who}`,
        body: `By primary sector: ${mixText(s.sectors)}. By region: ${mixText(s.regions)}.`,
        source,
      },
    },
  ];
  const fundPages = Math.ceil(s.funds.length / FUNDS_PER_PAGE);
  for (let p = 0; p < fundPages; p++) {
    slides.push({
      template: "LightFundList",
      props: {
        label: `New funds${fundPages > 1 ? ` · ${p + 1}/${fundPages}` : ""}`,
        headline: `[[${s.funds.length} ${s.funds.length === 1 ? "fund" : "funds"}]] announced`,
        funds: s.funds.slice(p * FUNDS_PER_PAGE, (p + 1) * FUNDS_PER_PAGE).map((r) => ({
          firm: r.firm,
          fund: r.fund,
          sizeType: sizeTypeLabel(r.size_type),
          ...(fundMoney(r) ? { money: fundMoney(r) } : {}),
        })),
        source: fundCoverageSourceLine(period.from, period.to),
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
        source: `Tech & Venture Radar analysis; figures ${COVERAGE_PHRASE}`,
      },
    });
  }
  slides.push({
    template: "Outro",
    props: { tagline: WATCH_OUTRO_TAGLINE, sourcesSummary: `${s.rows.length} funding alerts${s.funds.length ? ` and ${s.funds.length} fund posts` : ""} in our logs (see caption)` },
  });

  // --- Caption ---------------------------------------------------------------------
  const named = s.ranked.map((a) => `${a.name} (${roundsText(a.rounds.length)}, ${ledText(a)})`);
  const sameCount = s.notShown.length && s.notShown.every((a) => a.rounds.length === s.notShown[0].rounds.length);
  // Optional sentences are dropped (last first) when the caption would pass 100 words; the slides keep the detail.
  const factsFor = (short: number) =>
    [
      `Among rounds covered by Tech & Venture Radar in ${period.label}${focus ? ` (${focus.label})` : ""}, ${s.rows.length} in all, the most active investors were ${listJoin(named)}.`,
      s.tieCut ? `More investors tied on the same count; shown alphabetically.` : null,
      s.notShown.length
        ? `${s.notShown.length} more ${s.notShown.length === 1 ? "investor" : "investors"} backed ${sameCount ? roundsText(s.notShown[0].rounds.length) : "two or more rounds"}${sameCount && s.notShown.length > 1 ? " each" : ""}.`
        : null,
      `Rounds backed by ${who}, by primary sector: ${mixText(s.sectors)}; by region: ${mixText(s.regions)}.`,
      s.funds.length ? (short >= 2 ? `New funds: ${s.funds.length} (see slide).` : `New funds from ${listWithOthers([...new Set(s.funds.map((f) => f.firm))])} (see slide).`) : null,
      s.withoutInvestors && short < 1 ? `${s.withoutInvestors} ${s.withoutInvestors === 1 ? "round named" : "rounds named"} no investors.` : null,
    ]
      .filter(Boolean)
      .join(" ");
  const analysisPara = input.note?.analysis ? `Our read: ${input.note.analysis.body}` : null;
  const facts = [0, 1, 2].map(factsFor).find((f) => wordCount([f, analysisPara].filter(Boolean).join(" ")) <= CAPTION_WORDS.max) ?? factsFor(2);
  const regionKeys = focus?.kind === "region" ? [focus.id] : s.regions.map((r) => r.key);
  const hashtags = pickHashtags({
    ordered: [
      ...WATCH_HASHTAGS.core,
      ...(s.funds.length ? ["#NewFund"] : []),
      ...s.sectors.slice(0, 2).map((x) => (x.key in SECTORS ? SECTORS[x.key as Sector].hashtags[0] : null)),
      ...regionKeys.map((k) => (k in REGIONS ? REGIONS[k as Region].hashtags[0] : null)),
    ],
    general: WATCH_HASHTAGS.general,
    min: WATCH_HASHTAGS.min,
    max: WATCH_HASHTAGS.max,
  });
  const caption = assembleCaption({
    headline,
    paragraphs: [facts, analysisPara],
    sourceNames: ["Tech & Venture Radar funding log", ...s.rows.map(sourceNameOf), ...s.funds.map((f) => f.source_name)],
    hashtags,
    fix: {
      short: "Add an analysis in the note file data/investor-watch/<period-id>[-<focus>].json.",
      long: "Shorten the note analysis (the facts paragraph is computed).",
    },
  });
  assertCleanCopy({ "analysis.headline": input.note?.analysis?.headline, "analysis.body": input.note?.analysis?.body, caption: caption.text }, "Copy guard");
  assertCoverageNotes(slides, caption.text);

  const sources = [
    ...new Map(
      [
        ...s.rows.map((r) => ({ name: sourceNameOf(r), url: r.source_url, date: r.announced_date })),
        ...s.funds.map((f) => ({ name: f.source_name, url: f.source_url, date: f.announced_date })),
      ].map((x) => [x.url, x]),
    ).values(),
  ];
  return { ...storyPost({ postId, postDate, formatId: WATCH_FORMAT_ID, caption, sources, slides }), stats: s };
};
