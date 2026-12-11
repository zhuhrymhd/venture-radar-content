/**
 * VC MOVEMENT tests (node:test via tsx): caption and headline wording per size
 * type ("raised" never used for a target), BigNumber label per size type, undisclosed size,
 * duplicate rule with and without isUpdate, people / LPs only when sourced,
 * fund log, log:published routing, THE WEEK IN VC funds slide.
 * Temp files and sample fixtures only; never touches data/fund-log.csv.
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { FUND_HASHTAGS, SIZE_TYPE_IDS } from "../src/config/funds";
import { buildFund, heroHighlightFor } from "../src/formats/vc-movement/build";
import { sizeSentence } from "../src/formats/vc-movement/caption";
import { fundLogRowFor } from "../src/formats/vc-movement/log";
import { fundSlug, validateFundData } from "../src/formats/vc-movement/schema";
import { buildWeekInVc } from "../src/formats/week-in-vc/build";
import { validateFxFile } from "../src/formats/week-in-vc/fx";
import { readLog } from "../src/lib/fundingLog";
import { checkFundDuplicate, findFundHistory, markFundPublished, readFundLog, upsertFundLogRow, type FundLogRow } from "../src/lib/fundLog";

const FILES = {
  final: "data/funds/sample-alder-peak-ventures-fund-iii.json",
  first: "data/funds/sample-qamar-capital-fund-i.json",
  cvc: "data/funds/sample-corvane-energy-ventures.json",
} as const;
type Kind = keyof typeof FILES;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Data = any;
const load = (k: Kind): Data => JSON.parse(readFileSync(FILES[k], "utf8"));
const validate = (k: Kind, mutate: (d: Data) => void = () => {}) => {
  const d = load(k);
  mutate(d);
  return validateFundData(d, FILES[k]);
};
const build = (k: Kind, mutate?: (d: Data) => void) => buildFund(validate(k, mutate));
const facts = (b: ReturnType<typeof buildFund>) => b.post.slides.find((s) => s.template === "LightFacts")!.props as Data;
const hero = (b: ReturnType<typeof buildFund>) => b.post.slides[0].props as Data;
/** A headline that matches each size type (the copy must describe the figure the way the size type does). */
const HEADLINE: Record<string, string> = {
  target: "{{firm}} is raising {{fund}}, targeting [[{{size}}]]",
  "first-close": "{{firm}} holds a [[{{size}}]] first close",
  "final-close": "{{firm}} closes {{fund}} at [[{{size}}]]",
  "hard-cap": "{{firm}} sets a [[{{size}}]] hard cap for {{fund}}",
  commitment: "{{firm}} commits [[{{size}}]] to {{fund}}",
};
const rows = (b: ReturnType<typeof buildFund>) => facts(b).facts.map((r: Data) => `${r.label}: ${r.value}`);

test("samples build: slides, label, size-type highlight, post ids", () => {
  const f = build("final");
  assert.deepEqual(f.post.slides.map((s) => s.template), ["DarkHero", "DarkStatement", "LightFacts", "Outro"]);
  assert.equal(hero(f).label, "VC movement");
  assert.equal(hero(f).highlight, "Final close");
  assert.equal(hero(build("first")).highlight, "First close");
  assert.equal(hero(build("cvc")).highlight, "New CVC fund");
  assert.equal(hero(build("final", (d) => (d.sizeType = "target") && delete d.closeDate && (d.copy.headline = HEADLINE.target))).highlight, "Target size");
  // A corporate VC's close is a close, not a new fund.
  assert.equal(heroHighlightFor({ sizeType: "final-close", firm: { type: "cvc" } as Data }), "Final close");
  assert.equal(f.postId, "sample-vc-movement-alder-peak-ventures-fund-iii");
  assert.equal(build("cvc").postId, "sample-vc-movement-corvane-energy-ventures");
  assert.deepEqual(build("first").post.slides.map((s) => s.template), ["DarkHero", "LightFacts", "LightText", "Outro"]);
});

test("caption wording matches the size type; never 'raised' for a target or hard cap", () => {
  assert.match(build("final").caption.text, /Alder Peak Ventures has closed its €300M Fund III\./);
  assert.match(build("first").caption.text, /Qamar Capital has held a first close of €120M for Fund I\./);
  assert.match(build("cvc").caption.text, /Corvane Energy has committed \$200M to Corvane Energy Ventures\./);
  const cvcTarget = build("cvc", (d) => {
    d.sizeType = "target";
    d.copy.headline = "{{firm}} launches a fund targeting [[{{size}}]]";
  });
  assert.match(cvcTarget.caption.text, /Corvane Energy has launched Corvane Energy Ventures, a corporate venture fund targeting \$200M\./);
  const vcTarget = build("final", (d) => {
    d.sizeType = "target";
    delete d.closeDate;
    d.copy.headline = "{{firm}} is raising {{fund}}, targeting [[{{size}}]]";
    d.copy.statement = "Backing first rounds in [[applied AI]] and climate";
  });
  assert.match(vcTarget.caption.text, /Alder Peak Ventures is raising Fund III, a fund targeting €300M\./);
  const hardCap = build("final", (d) => {
    d.sizeType = "hard-cap";
    delete d.closeDate;
    d.copy.headline = "{{firm}} sets a [[{{size}}]] hard cap for {{fund}}";
    d.copy.statement = "Backing first rounds in [[applied AI]] and climate";
  });
  assert.match(hardCap.caption.text, /is raising Fund III, a fund with a hard cap of €300M\./);
  const commitment = build("final", (d) => {
    d.sizeType = "commitment";
    delete d.closeDate;
    d.copy.headline = "{{firm}} commits [[{{size}}]] to {{fund}}";
    d.copy.statement = "Backing first rounds in [[applied AI]] and climate";
  });
  assert.match(commitment.caption.text, /Alder Peak Ventures has committed €300M to Fund III\./);
  for (const b of [vcTarget, hardCap, cvcTarget]) {
    assert.ok(!/\braised?\b|\braises\b/i.test(b.caption.text), `"raised" in: ${b.caption.text}`);
    const first = b.caption.mainText.split(/(?<=\.)\s/)[0];
    assert.ok(!/\bclosed?\b/i.test(first), `a target is not a close: ${first}`);
  }
  // Closes and targets use past / future tense for the focus sentence.
  assert.match(build("final").caption.text, /The fund backs seed and early-stage companies in AI and climate tech across Europe, with tickets of €1M–€8M\./);
  assert.match(build("cvc").caption.text, /The capital will back early-stage and growth-stage companies/);
  // Reported funds say "reportedly".
  const reported = validate("final", (d) => {
    d.reported = true;
    d.copy.headline = "{{firm}} reportedly closes {{fund}} at [[{{size}}]]";
  });
  assert.match(sizeSentence(reported), /has reportedly closed its €300M Fund III/);
  assert.throws(() => validate("final", (d) => (d.reported = true)), /reportedly/);
  assert.throws(() => validate("final", (d) => (d.sources = [d.sources[1]])), /official/);
});

test("headline and statement wording match the size type", () => {
  const withType = (t: string, headline: string, statement?: string) =>
    validate("cvc", (d) => {
      d.sizeType = t;
      d.copy.headline = headline;
      if (statement !== undefined) d.copy.statement = statement;
    });
  // The original Corvane headline: a target that reads like a fund already raised.
  assert.throws(() => withType("target", "{{firm}} launches a [[{{size}}]] venture fund"), /sizeType is "target": a headline that shows \{\{size\}\} must say "targeting"/);
  assert.doesNotThrow(() => withType("target", "{{firm}} launches a fund targeting [[{{size}}]]"));
  // "raised" / "closes" only for closes, in the headline and the statement.
  assert.throws(() => withType("target", "{{firm}} raises [[{{size}}]] targeting a fund"), /"raises" is only for a first or final close/);
  assert.throws(() => withType("hard-cap", "{{firm}} closes [[{{size}}]] hard cap"), /"closes" is only for a first or final close/);
  assert.throws(() => withType("commitment", "{{firm}} commits [[{{size}}]]", "Capital already [[raised]] for pilots"), /"raised" is only for a first or final close[\s\S]*at copy\.statement/);
  assert.doesNotThrow(() => withType("final-close", "{{firm}} closes {{fund}} at [[{{size}}]]"));
  assert.doesNotThrow(() => withType("first-close", "{{firm}} raises [[{{size}}]] in a first close"));
  assert.throws(() => withType("first-close", "{{firm}} raises [[{{size}}]] for {{fund}}"), /must say "first close"/);
  // "commits" only for a commitment; a commitment must say so.
  assert.throws(() => withType("target", "{{firm}} commits to a fund targeting [[{{size}}]]"), /"commits" is only for a commitment/);
  assert.throws(() => withType("commitment", "{{firm}} backs a [[{{size}}]] venture fund"), /must say "commits"/);
  assert.throws(() => withType("hard-cap", "{{firm}} launches a [[{{size}}]] fund"), /must say "hard cap"/);
  // Without {{size}} only the verb rules apply.
  assert.doesNotThrow(() => withType("target", "{{firm}} is raising [[{{fund}}]]"));
});

test("BigNumber label per size type", () => {
  const labels: Record<string, string> = {
    target: "Target",
    "first-close": "First close",
    "final-close": "Final close",
    "hard-cap": "Hard cap",
    commitment: "Commitment",
  };
  for (const t of SIZE_TYPE_IDS) {
    const b = build("final", (d) => {
      d.sizeType = t;
      d.copy.headline = HEADLINE[t];
      delete d.previousFund; // keeps every wording under 100 words
      if (t !== "final-close" && t !== "first-close") delete d.closeDate;
    });
    assert.equal(facts(b).moneyLabel, labels[t], t);
  }
  // closeDate only for closes.
  assert.throws(() => validate("final", (d) => (d.sizeType = "target")), /closeDate is only for a first or final close/);
});

test("undisclosed size: 'Undisclosed', no number, no {{size}}", () => {
  const b = build("final", (d) => {
    d.fund.size = "undisclosed";
    d.copy.headline = "{{firm}} closes [[{{fund}}]]";
  });
  assert.equal(facts(b).figureText, "Undisclosed");
  assert.equal(facts(b).money, undefined);
  assert.equal(facts(b).moneyLabel, "Final close");
  assert.match(b.caption.text, /Alder Peak Ventures has closed Fund III; the fund size was not disclosed\./);
  assert.ok(!/€300M/.test(b.caption.text));
  assert.throws(() => validate("final", (d) => (d.fund.size = "undisclosed")), /can't use \{\{size\}\}/);
  // Typed figures in the copy fail.
  assert.throws(() => build("final", (d) => (d.copy.headline = "{{firm}} closes [[€300M]] fund")), /hand-typed figure/);
});

test("fact rows: focus, ticket size if stated, close date or announced date", () => {
  assert.deepEqual(rows(build("final")), [
    "Firm: Alder Peak Ventures",
    "Fund: Fund III",
    "Stage focus: Seed, Early stage",
    "Sector focus: AI, Climate tech",
    "Region focus: Europe",
    "Ticket size: €1M–€8M",
    "Close date: 1 Dec 2026",
  ]);
  assert.deepEqual(rows(build("first")).slice(-2), ["Region focus: Middle East, Europe", "Announced: 4 Dec 2026"]);
  const generalist = build("final", (d) => {
    d.focus.sectors = [];
    d.focus.regions = ["global"];
    delete d.focus.ticketSize;
  });
  assert.ok(rows(generalist).includes("Sector focus: Sector-agnostic"));
  assert.ok(rows(generalist).includes("Region focus: Global"));
  assert.ok(!rows(generalist).some((r: string) => r.startsWith("Ticket size")));
  assert.throws(() => validate("final", (d) => (d.focus.regions = ["global", "europe"])), /"global" stands alone/);
  // No stated geography: "Not stated" on the slide, no region in the caption or the hashtags (never inferred from the HQ).
  const unstated = build("final", (d) => (d.focus.regions = []));
  assert.ok(rows(unstated).includes("Region focus: Not stated"));
  assert.doesNotMatch(unstated.caption.text, /\bacross (Europe|North America)|#EuropeanStartups/);
  assert.throws(() => validate("final", (d) => (d.focus.ticketSize.min = 9_000_000)), /larger than ticketSize\.max/);
});

test("people, LPs and previous fund only when sourced", () => {
  // Present and sourced → in the caption.
  assert.match(build("final").caption.text, /The fund is managed by Marit de Vries \(Managing Partner\)\./);
  assert.match(build("final").caption.text, /Its previous fund, Fund II, was €180M\./);
  assert.match(build("first").caption.text, /Limited partners include Gulf Horizon Holdings and Saffron Family Office\./);
  // No source → invalid.
  assert.throws(() => validate("final", (d) => delete d.people[0].source), /people/);
  assert.throws(() => validate("first", (d) => delete d.lps.source), /lps/);
  assert.throws(() => validate("final", (d) => delete d.previousFund.source), /previousFund/);
  // Source index must point at a real source.
  assert.throws(() => validate("first", (d) => (d.lps.source = 4)), /Source index 4/);
  assert.throws(() => validate("final", (d) => (d.people[0].source = 2)), /people\.0\.source is 2/);
  // Absent → nothing guessed.
  const none = build("first", (d) => {
    delete d.lps;
    delete d.people;
  });
  assert.ok(!/Limited partners|managed by/.test(none.caption.text));
});

test("hashtags: curated, fund tags first, 5–8", () => {
  for (const k of Object.keys(FILES) as Kind[]) {
    const tags = build(k).caption.hashtags;
    assert.deepEqual(tags.slice(0, 2), [...FUND_HASHTAGS.core]);
    assert.ok(tags.length >= 5 && tags.length <= 8, `${tags.length} tags`);
    assert.equal(new Set(tags).size, tags.length);
  }
  assert.ok(build("cvc").caption.hashtags.includes("#CorporateVC"));
  assert.ok(!build("final").caption.hashtags.includes("#CorporateVC"));
});

test("file name: slug is firm + fund", () => {
  assert.equal(fundSlug({ firm: { name: "Alder Peak Ventures" }, fund: { name: "Fund III" } } as Data), "alder-peak-ventures-fund-iii");
  assert.equal(fundSlug({ firm: { name: "Corvane Energy" }, fund: { name: "Corvane Energy Ventures" } } as Data), "corvane-energy-ventures");
  assert.throws(() => validateFundData(load("final"), "data/funds/sample-alder-peak.json"), /expected "alder-peak-ventures-fund-iii"/);
});

const row = (over: Partial<FundLogRow>): FundLogRow => ({
  date: "2026-12-03",
  announced_date: "2026-12-03",
  firm: "Alder Peak Ventures",
  firm_type: "vc",
  fund: "Fund III",
  size: "120000000",
  currency: "EUR",
  size_type: "first-close",
  regions: "europe",
  sectors: "ai; climate",
  source_name: "Alder Peak Ventures announcement",
  source_url: "https://example.com/alder-peak/fund-iii",
  post_id: "2026-07-01-vc-movement-alder-peak-ventures-fund-iii",
  status: "rendered",
  published_date: "",
  ...over,
});

test("duplicate rule: same firm + fund + size type within 180 days, unless isUpdate", () => {
  const log = [row({ size_type: "final-close", announced_date: "2026-11-01", post_id: "2026-11-01-vc-movement-alder-peak-ventures-fund-iii" })];
  const cand = (over: Partial<Parameters<typeof checkFundDuplicate>[1]> = {}) => ({
    postId: "2026-12-10-vc-movement-alder-peak-ventures-fund-iii",
    firm: "Alder Peak Ventures",
    fund: "Fund III",
    sizeType: "final-close",
    announcedDate: "2026-12-10",
    ...over,
  });
  assert.throws(() => checkFundDuplicate(log, cand()), /FundDuplicate|Duplicate/);
  // Case and punctuation don't matter.
  assert.throws(() => checkFundDuplicate(log, cand({ firm: "ALDER PEAK VENTURES.", fund: "fund iii" })), /Duplicate/);
  // With isUpdate + reason it passes; without a reason it doesn't.
  assert.equal(checkFundDuplicate(log, cand({ isUpdate: true, updateReason: "Corrected fund size" })).length, 1);
  assert.throws(() => checkFundDuplicate(log, cand({ isUpdate: true })), /Duplicate/);
  // A size-type change (first close → final close) is a valid update, not a duplicate.
  const first = [row({})];
  assert.equal(checkFundDuplicate(first, cand()).length, 0);
  assert.equal(findFundHistory(first, cand()).length, 1);
  // Outside 180 days, another fund, or a re-render of the same post: not a duplicate.
  assert.equal(checkFundDuplicate(log, cand({ announcedDate: "2027-05-01" })).length, 0);
  assert.equal(checkFundDuplicate(log, cand({ fund: "Fund IV" })).length, 0);
  assert.equal(checkFundDuplicate(log, cand({ postId: log[0].post_id })).length, 0);
  // Data files: isUpdate needs a reason.
  assert.throws(() => validate("final", (d) => (d.isUpdate = true)), /updateReason/);
});

test("fund log: row, upsert keeps published status, markFundPublished, log:published routing", () => {
  const dir = mkdtempSync(join(tmpdir(), "fund-log-"));
  const path = join(dir, "fund-log.csv");
  const r = fundLogRowFor(validate("final"), build("final"));
  assert.equal(r.size, "300000000");
  assert.equal(r.size_type, "final-close");
  assert.equal(r.firm_type, "vc");
  assert.equal(r.source_name, "Alder Peak Ventures announcement");
  const u = fundLogRowFor(validate("final", (d) => ((d.fund.size = "undisclosed"), (d.copy.headline = "{{firm}} closes [[{{fund}}]]"))), build("final"));
  assert.equal(u.size, "");
  assert.equal(u.currency, "");
  assert.equal(upsertFundLogRow(path, r), "appended");
  assert.equal(markFundPublished(path, r.post_id, "2026-12-05").status, "published");
  assert.equal(upsertFundLogRow(path, { ...r, sectors: "ai" }), "replaced");
  assert.equal(readFundLog(path)[0].status, "published");
  // npm run log:published picks the fund log from the post id.
  const path2 = join(dir, "fund-log-2.csv");
  upsertFundLogRow(path2, { ...r, post_id: "2026-12-03-vc-movement-alder-peak-ventures-fund-iii" });
  const out = execFileSync(
    "node_modules/.bin/tsx",
    ["scripts/log.mts", "published", "2026-12-03-vc-movement-alder-peak-ventures-fund-iii", "--date=2026-12-04", `--log=${path2}`],
    { encoding: "utf8" },
  );
  assert.match(out, /marked published on 2026-12-04/);
  assert.equal(readFundLog(path2)[0].published_date, "2026-12-04");
});

// --- THE WEEK IN VC: "New funds this week" -----------------------------------------------

const WEEK = "data/samples/week-in-vc";
const MONDAY = "2026-11-30";
const weekInput = () => {
  const r = readLog(`${WEEK}/funding-log.csv`);
  const fx = validateFxFile(JSON.parse(readFileSync(`${WEEK}/fx/2026-12-04.json`, "utf8")), {
    fileName: `${WEEK}/fx/2026-12-04.json`,
    monday: MONDAY,
    sunday: "2026-12-06",
    currencies: [...new Set(r.map((x) => x.currency))],
  }).fx;
  return { monday: MONDAY, rows: r, fx, sample: true };
};
const fundSlides = (b: ReturnType<typeof buildWeekInVc>) => b.post.slides.filter((s) => s.template === "LightFundList");

test("Week in VC: funds slide only when the fund log has rows in that week", () => {
  const funds = readFundLog(`${WEEK}/fund-log.csv`);
  // No fund rows → no slide, caption unchanged.
  const without = buildWeekInVc(weekInput());
  assert.equal(fundSlides(without).length, 0);
  assert.ok(!/New funds/.test(without.caption.text));
  // Rows only outside the week → no slide.
  const outside = buildWeekInVc({ ...weekInput(), funds: funds.filter((f) => f.announced_date > "2026-12-06") });
  assert.equal(fundSlides(outside).length, 0);
  // Rows in the week → one slide, date order, size + size type, no total.
  const withFunds = buildWeekInVc({ ...weekInput(), funds });
  const [slide] = fundSlides(withFunds);
  const p = slide.props as Data;
  assert.equal(p.label, "New funds this week");
  assert.equal(p.headline, "[[2 funds]] announced");
  assert.deepEqual(
    p.funds.map((f: Data) => `${f.firm} | ${f.fund} | ${f.sizeType} | ${f.money?.amount ?? "undisclosed"}`),
    ["Alder Peak Ventures | Fund III | Final close | 300000000", "Qamar Capital | Fund I | First close | 120000000"],
  );
  assert.ok(!/total|\{\{/i.test(JSON.stringify(p)), "no total on the funds slide");
  assert.match(withFunds.caption.text, /New funds/);
  assert.match(withFunds.caption.text, /Alder Peak Ventures announcement/);
  // Undisclosed fund sizes show as undisclosed (no money).
  const undisclosed = buildWeekInVc({ ...weekInput(), funds: funds.map((f) => ({ ...f, size: "", currency: "" })) });
  assert.equal((fundSlides(undisclosed)[0].props as Data).funds[0].money, undefined);
});
