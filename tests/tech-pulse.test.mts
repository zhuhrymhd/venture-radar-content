/**
 * TECH PULSE tests (node:test via tsx): free-text numbers rejected, stat
 * formatting per kind, 2–4 stats, at least one primary source (stats cite
 * primary sources), regulation status wording, 30-day duplicate rule,
 * LightStatGrid limits (the render-level overflow guard is Test-StatGridOverflow
 * in `npm test`), caption, tech pulse log + log:published routing.
 * Temp files and sample fixtures only; never touches data/tech-pulse-log.csv.
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  buildTechPulse,
  heroHighlightFor,
  statTag,
} from "../src/formats/tech-pulse/build";
import { statusSentence } from "../src/formats/tech-pulse/caption";
import { pulseLogRowFor } from "../src/formats/tech-pulse/log";
import { validateTechPulseData } from "../src/formats/tech-pulse/schema";
import { formatMoney } from "../src/lib/money";
import { formatStat } from "../src/lib/stats";
import {
  checkPulseDuplicate,
  readPulseLog,
  upsertPulseLogRow,
  type PulseLogRow,
} from "../src/lib/techPulseLog";
import { lightStatGridSchema } from "../src/templates/schemas";

const FILES = {
  regulation: "data/tech-pulse/sample-northbridge-ai-audit-rule.json",
  cost: "data/tech-pulse/sample-inference-price-cut.json",
} as const;
type Kind = keyof typeof FILES;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Data = any;
const load = (k: Kind): Data => JSON.parse(readFileSync(FILES[k], "utf8"));
const validate = (k: Kind, mutate: (d: Data) => void = () => {}) => {
  const d = load(k);
  mutate(d);
  return validateTechPulseData(d, FILES[k]);
};
const build = (k: Kind, mutate?: (d: Data) => void) =>
  buildTechPulse(validate(k, mutate));
const props = (b: ReturnType<typeof buildTechPulse>, i: number) =>
  b.post.slides[i].props as Data;

test("samples build: 6 slides, hero highlight, key numbers, who is affected, analysis", () => {
  for (const k of Object.keys(FILES) as Kind[]) {
    const b = build(k);
    assert.deepEqual(
      b.post.slides.map((s) => s.template),
      [
        "DarkHero",
        "DarkStatement",
        "LightStatGrid",
        "LightText",
        "LightText",
        "Outro",
      ],
      k,
    );
    assert.equal(props(b, 0).label, "Tech pulse");
    assert.equal(props(b, 2).label, "Key numbers");
    assert.equal(props(b, 3).label, "Who is affected");
    assert.equal(props(b, 3).kind, "context");
    assert.equal(props(b, 4).label, "Analysis");
    assert.equal(props(b, 4).kind, "analysis");
    assert.match(props(b, 4).body, /^For investors, .+ For founders, .+/);
  }
  const r = build("regulation");
  assert.equal(props(r, 0).highlight, "New AI rule");
  assert.equal(
    props(r, 0).headline,
    "Northbridge adopts [[mandatory AI audits]] for hiring and lending",
  );
  assert.equal(props(r, 2).headline, "The rule [[in numbers]]");
  assert.deepEqual(
    props(r, 2).stats.map(
      (s: Data) => `${formatStat(s)} | ${s.label} | ${s.tag}`,
    ),
    [
      "41% | of large firms use AI in hiring or lending | 2026 · Halden Research AI Compliance Outlook",
      "€1.2B | yearly AI audit market expected by 2030 | Oct 2026 · Halden Research AI Compliance Outlook",
      "3,400 | companies in scope | 24 Nov 2026 · Northbridge Digital Authority",
    ],
  );
  const c = build("cost");
  assert.equal(props(c, 0).highlight, "Cost shift");
  assert.equal(
    props(c, 0).headline,
    "Meridian cuts AI inference prices by [[62%]]",
  );
  assert.equal(
    props(c, 1).body,
    "Meridian Cloud cut the list price of its large-model inference by 62% in all regions.",
  );
  assert.equal(props(c, 2).headline, undefined);
  assert.equal(props(c, 2).stats.length, 4);
});

test("free-text numbers are rejected everywhere we write; figures come from keyStats via {{statN}}", () => {
  const cases: [string, (d: Data) => void][] = [
    [
      "copy.headline",
      (d) => (d.copy.headline = "Inference gets [[3x cheaper]]"),
    ],
    ["copy.statement", (d) => (d.copy.statement = "Prices fall by [[62%]]")],
    [
      "development.text",
      (d) =>
        (d.development.text =
          "Meridian Cloud cut its inference prices by 62 percent."),
    ],
    [
      "whoIsAffected.body",
      (d) =>
        (d.whoIsAffected.body =
          "Around 1,200 resellers face price pressure, the index finds."),
    ],
    [
      "implications.forFounders",
      (d) =>
        (d.implications.forFounders = "plan for 18 months of falling prices."),
    ],
    [
      "implications.forInvestors",
      (d) => (d.implications.forInvestors = "back the 3 cheapest providers."),
    ],
    [
      "keyStats[1].label",
      (d) => (d.keyStats[1].label = "lower cost per task, across 500 firms"),
    ],
    ["copy.highlight", (d) => (d.copy.highlight = "Two billion tokens")],
  ];
  for (const [field, mutate] of cases) {
    const f = field.replace(/[.[\]]/g, "\\$&");
    assert.throws(
      () => validate("cost", mutate),
      new RegExp(`free-text number[\\s\\S]*at ${f}`),
      field,
    );
  }
  // Years, dates and digits inside names are fine; placeholders are the way to show figures.
  validate(
    "cost",
    (d) =>
      (d.development.text =
        "Meridian Cloud cut prices for GPT-5 class models by {{stat1}} from 1 December 2026."),
  );
  validate("cost", (d) => (d.development.text = "Meridian Cloud cut prices by {{stat1}}, replacing the 2019 price list."));
  assert.throws(() => validate("cost", (d) => (d.development.text = "Meridian Cloud cut prices by USD 4 per million tokens.")), /free-text number/);
  assert.throws(
    () =>
      validate(
        "cost",
        (d) => (d.copy.headline = "Meridian cuts prices by [[{{stat5}}]]"),
      ),
    /\{\{stat5\}\} doesn't exist/,
  );
  // Stat values must be numbers, never text.
  assert.throws(
    () => validate("cost", (d) => (d.keyStats[0].value = "62%")),
    /keyStats/,
  );
});

test("stat formatting per kind, consistent with the money formatter", () => {
  assert.equal(formatStat({ value: 12, kind: "percent" }), "12%");
  assert.equal(formatStat({ value: 13.5, kind: "percent" }), "13.5%");
  assert.equal(formatStat({ value: -4.2, kind: "percent" }), "−4.2%");
  assert.equal(
    formatStat({ value: 4_200_000_000, kind: "money", currency: "EUR" }),
    "€4.2B",
  );
  assert.equal(
    formatStat({ value: 50_000_000, kind: "money", currency: "AED" }),
    formatMoney({ amount: 50_000_000, currency: "AED" }),
  );
  assert.equal(formatStat({ value: 3.5, kind: "multiple" }), "3.5×");
  assert.equal(formatStat({ value: 10, kind: "multiple" }), "10×");
  assert.equal(
    formatStat({ value: 18, kind: "duration", unit: "months" }),
    "18 months",
  );
  assert.equal(
    formatStat({ value: 1, kind: "duration", unit: "years" }),
    "1 year",
  );
  assert.equal(formatStat({ value: 1200, kind: "count" }), "1,200");
  assert.equal(formatStat({ value: 2_400_000, kind: "count" }), "2.4M");
  // Invalid combinations throw (and fail validation).
  assert.throws(
    () => formatStat({ value: 5, kind: "money" }),
    /needs a currency/,
  );
  assert.throws(
    () => formatStat({ value: 5, kind: "duration" }),
    /needs a unit/,
  );
  assert.throws(
    () => formatStat({ value: 5, kind: "percent", currency: "EUR" }),
    /currency is only for kind "money"/,
  );
  assert.throws(() => formatStat({ value: -3, kind: "count" }), /positive/);
  assert.throws(
    () => formatStat({ value: 2.5, kind: "count" }),
    /whole number/,
  );
  assert.throws(
    () => validate("cost", (d) => delete d.keyStats[2].unit),
    /needs a unit/,
  );
});

test("2–4 key stats, in the data file and in the template", () => {
  assert.throws(
    () => validate("cost", (d) => (d.keyStats = d.keyStats.slice(0, 1))),
    /keyStats needs 2–4 stats/,
  );
  assert.throws(
    () => validate("cost", (d) => d.keyStats.push({ ...d.keyStats[0] })),
    /keyStats needs 2–4 stats/,
  );
  const tile = {
    value: 12,
    kind: "percent",
    label: "of firms",
    tag: "2026 · Source",
  };
  assert.ok(
    lightStatGridSchema.safeParse({
      label: "Key numbers",
      stats: [tile, tile],
      source: "S",
    }).success,
  );
  assert.ok(
    !lightStatGridSchema.safeParse({
      label: "Key numbers",
      stats: [tile],
      source: "S",
    }).success,
  );
  assert.ok(
    !lightStatGridSchema.safeParse({
      label: "Key numbers",
      stats: [tile, tile, tile, tile, tile],
      source: "S",
    }).success,
  );
  assert.ok(
    !lightStatGridSchema.safeParse({
      label: "Key numbers",
      stats: [tile, tile],
    }).success,
    "source line required",
  );
});

test("sources: at least 2, at least one primary; stats cite a primary source (the original report)", () => {
  assert.throws(
    () => validate("cost", (d) => (d.sources = d.sources.slice(0, 1))),
    /at least 2 sources/,
  );
  assert.throws(
    () =>
      validate("cost", (d) => {
        for (const s of d.sources) s.type = "media";
      }),
    /at least one primary source/,
  );
  // A stat citing press coverage of a report fails: cite the report itself.
  assert.throws(
    () => validate("cost", (d) => (d.keyStats[1].source = 2)),
    /Cloud Economics Review" \(media\)[\s\S]*ORIGINAL research report/,
  );
  assert.throws(
    () => validate("cost", (d) => (d.keyStats[1].source = 7)),
    /out of range/,
  );
});

test("regulation status: required, and the wording must match it", () => {
  const proposed = (d: Data) => {
    d.development.status = "proposed";
    delete d.development.effectiveDate;
    d.development.text =
      "The Northbridge Digital Authority proposed independent audits of AI used in hiring and lending.";
    d.copy.headline =
      "Northbridge proposes [[mandatory AI audits]] for hiring and lending";
    d.copy.highlight = "Proposed AI rule";
  };
  const b = build("regulation", proposed);
  assert.match(b.caption.mainText, /Status: proposal, not yet adopted\./);
  // A proposal never reads as adopted or in force, and must say it's a proposal.
  assert.throws(
    () =>
      validate(
        "regulation",
        (d) => (
          proposed(d),
          (d.copy.headline = "Northbridge adopts [[mandatory AI audits]]")
        ),
      ),
    /reads as adopted[\s\S]*"proposed"/,
  );
  assert.throws(
    () =>
      validate(
        "regulation",
        (d) => (proposed(d), (d.copy.highlight = "New AI rule")),
      ),
    /reads as adopted/,
  );
  assert.throws(
    () =>
      validate(
        "regulation",
        (d) => (
          proposed(d),
          (d.copy.headline = "Northbridge wants [[mandatory AI audits]]"),
          (d.copy.statement = "AI in hiring must be [[audited]]")
        ),
      ),
    /must say so \("proposed", "proposal"/,
  );
  assert.throws(
    () =>
      validate(
        "regulation",
        (d) => (
          proposed(d),
          (d.development.effectiveDate = { date: "2028-05-01", source: 0 })
        ),
      ),
    /A proposal has no effective date/,
  );
  // Adopted: not "in force" yet; an effective date already passed means it is in force.
  assert.throws(
    () =>
      validate(
        "regulation",
        (d) => (d.copy.statement = "AI audits are [[now in force]]"),
      ),
    /reads as in force[\s\S]*"adopted"/,
  );
  assert.throws(
    () =>
      validate(
        "regulation",
        (d) => (d.development.effectiveDate.date = "2026-11-01"),
      ),
    /status is "in-force", not "adopted"/,
  );
  assert.match(
    build("regulation").caption.mainText,
    /Status: adopted, applies from 1 May 2028\./,
  );
  // In force needs the date it applies from.
  const inForce = (d: Data) => {
    d.development.status = "in-force";
    d.development.effectiveDate.date = "2026-11-24";
  };
  assert.match(
    build(
      "regulation",
      (d) => (
        inForce(d),
        (d.copy.statement = "AI audits are [[now in force]]")
      ),
    ).caption.mainText,
    /Status: in force since 24 Nov 2026\./,
  );
  assert.throws(
    () =>
      validate(
        "regulation",
        (d) => (inForce(d), delete d.development.effectiveDate),
      ),
    /"in-force" needs effectiveDate/,
  );
  // Status is required for regulation / policy / standards and rejected elsewhere.
  assert.throws(
    () => validate("regulation", (d) => delete d.development.status),
    /needs a status/,
  );
  assert.throws(
    () => validate("cost", (d) => (d.development.status = "adopted")),
    /status is only for regulation/,
  );
  // Default hero highlight says the status.
  assert.equal(
    heroHighlightFor({
      development: { type: "regulation", status: "proposed" } as Data,
    }),
    "Proposed regulation",
  );
  assert.equal(
    heroHighlightFor({
      development: { type: "standard", status: "adopted" } as Data,
    }),
    "Adopted standard",
  );
  assert.equal(
    heroHighlightFor({
      development: { type: "policy", status: "in-force" } as Data,
    }),
    "Policy in force",
  );
  assert.equal(statusSentence(validate("cost")), null);
});

test("30-day duplicate rule: same topic slug, unless isUpdate", () => {
  const row = (
    date: string,
    post_id = `${date}-tech-pulse-inference-price-cut`,
  ): PulseLogRow => ({
    date,
    topic_slug: "inference-price-cut",
    sector: "ai; saas",
    regions: "global",
    source_names: "A; B",
    source_urls: "https://example.com/a; https://example.com/b",
    post_id,
    status: "rendered",
    published_date: "",
  });
  const cand = (postDate: string, over: object = {}) => ({
    postId: `${postDate}-tech-pulse-inference-price-cut`,
    topicSlug: "inference-price-cut",
    postDate,
    ...over,
  });
  assert.throws(
    () => checkPulseDuplicate([row("2026-12-01")], cand("2026-12-31")),
    /already posted within 30 days[\s\S]*isUpdate/,
  );
  assert.deepEqual(
    checkPulseDuplicate([row("2026-12-01")], cand("2027-01-01")),
    [],
  );
  assert.equal(
    checkPulseDuplicate(
      [row("2026-12-01")],
      cand("2026-12-10", {
        isUpdate: true,
        updateReason: "Price cut extended to all models",
      }),
    ).length,
    1,
  );
  assert.deepEqual(
    checkPulseDuplicate([row("2026-12-01")], { ...cand("2026-12-01") }),
    [],
    "a re-render of the same post doesn't count",
  );
  assert.deepEqual(
    checkPulseDuplicate(
      [{ ...row("2026-12-01"), topic_slug: "other-topic" }],
      cand("2026-12-05"),
    ),
    [],
  );
  assert.throws(
    () => validate("cost", (d) => (d.isUpdate = true)),
    /needs an "updateReason"/,
  );
});

test("implications: start lowercase, and both lines fit the 3-line Analysis body together", () => {
  assert.throws(
    () =>
      validate(
        "cost",
        (d) =>
          (d.implications.forInvestors = "Favour apps with their own data."),
      ),
    /completes "For investors, …"/,
  );
  validate(
    "cost",
    (d) =>
      (d.implications.forInvestors = "AI-native apps with their own data win."),
  );
  assert.throws(
    () =>
      validate(
        "cost",
        (d) =>
          (d.implications.forFounders =
            "re-test every feature that was too costly to run before, and reprice the plans."),
      ),
    /keep them under 105 together/,
  );
});

test("LightStatGrid limits: label and tag length; long source names fail the tag", () => {
  const tile = {
    value: 12,
    kind: "percent",
    label: "of firms",
    tag: "2026 · Source",
  };
  assert.ok(
    !lightStatGridSchema.safeParse({
      label: "K",
      stats: [tile, { ...tile, label: "x".repeat(61) }],
      source: "S",
    }).success,
  );
  assert.ok(
    !lightStatGridSchema.safeParse({
      label: "K",
      stats: [tile, { ...tile, tag: "x".repeat(49) }],
      source: "S",
    }).success,
  );
  assert.ok(
    !lightStatGridSchema.safeParse({
      label: "K",
      stats: [tile, { ...tile, kind: "money" }],
      source: "S",
    }).success,
    "money without currency",
  );
  const d = validate(
    "regulation",
    (x) =>
      (x.sources[1].name =
        "Halden Research Annual AI Compliance and Governance Outlook"),
  );
  assert.throws(
    () => statTag(d, 0),
    /longer than 48 characters: shorten the name of source 1/,
  );
});

test("caption: 50–100 words, facts first, numbers only from keyStats, Our read, #TechPulse", () => {
  for (const k of Object.keys(FILES) as Kind[]) {
    const b = build(k);
    assert.ok(
      b.caption.words >= 50 && b.caption.words <= 100,
      `${k}: ${b.caption.words} words`,
    );
    const paras = b.caption.mainText.split("\n\n");
    assert.match(paras[0], /^On \d{1,2} \w{3} 2026, /);
    assert.match(
      paras[paras.length - 1],
      /^Our read: For investors, .+ For founders, /,
    );
    assert.equal(b.caption.hashtags[0], "#TechPulse");
    assert.ok(b.caption.hashtags.length >= 5 && b.caption.hashtags.length <= 8);
    // Every figure in the caption is a formatted key stat (dates aside).
    const stats = validate(k).keyStats.map((s) => formatStat(s));
    const figures =
      b.caption.mainText
        .replace(/\b\d{1,2} \w{3} \d{4}\b/g, "")
        .replace(/\b(19|20)\d{2}\b/g, "")
        .match(
          /[€$£]?\d[\d.,]*[%×BMK]?(?: (?:months?|years?|weeks?|days?)\b)?/g,
        ) ?? [];
    for (const f of figures)
      assert.ok(
        stats.some((s) => s === f || s.startsWith(f)),
        `${k}: "${f}" is not a key stat (${stats.join(", ")})`,
      );
  }
  // A stat shown through {{statN}} in the text isn't listed again.
  const c = build("cost");
  assert.equal(c.caption.mainText.match(/62%/g)?.length, 1);
  assert.match(
    build("regulation").caption.hashtags.join(" "),
    /#TechRegulation/,
  );
  // Over 100 words fails with the count.
  const long = "and the change reaches app makers, cloud resellers, model labs and the teams that buy their tools in the same way";
  assert.throws(
    () =>
      build("cost", (d) => {
        d.development.text = `Meridian Cloud cut its inference list price by {{stat1}} in all regions, ${long}.`.slice(0, 159);
        d.whoIsAffected.body = `Usage-priced products face price pressure, ${long}.`.slice(0, 159);
      }),
    /must be 50–100/,
  );
});

test("tech pulse log: row fields, log:published routes tech-pulse ids to the tech pulse log", () => {
  const dir = mkdtempSync(join(tmpdir(), "pulse-log-"));
  const path = join(dir, "tech-pulse-log.csv");
  const r = pulseLogRowFor(validate("regulation"), build("regulation"));
  assert.equal(r.topic_slug, "northbridge-ai-audit-rule");
  assert.equal(r.sector, "ai; saas");
  assert.equal(r.regions, "europe");
  assert.equal(
    r.source_names,
    "Northbridge Digital Authority; Halden Research AI Compliance Outlook; Digital Policy Weekly",
  );
  assert.equal(r.source_urls.split("; ").length, 3);
  assert.equal(r.post_id, "sample-tech-pulse-northbridge-ai-audit-rule");
  assert.equal(
    upsertPulseLogRow(path, {
      ...r,
      post_id: "2026-12-11-tech-pulse-northbridge-ai-audit-rule",
      date: "2026-12-11",
    }),
    "appended",
  );
  const out = execFileSync(
    "node_modules/.bin/tsx",
    [
      "scripts/log.mts",
      "published",
      "2026-12-11-tech-pulse-northbridge-ai-audit-rule",
      "--date=2026-12-12",
      `--log=${path}`,
    ],
    { encoding: "utf8" },
  );
  assert.match(out, /marked published on 2026-12-12/);
  assert.equal(readPulseLog(path)[0].status, "published");
});
