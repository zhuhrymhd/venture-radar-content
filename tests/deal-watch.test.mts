/**
 * DEAL WATCH tests (node:test via tsx): undisclosed values, figure-type labels,
 * status wording, cross-border regions, duplicate rule, "reportedly" rule,
 * placeholders, deal log. Temp files only; never touches data/deal-log.csv.
 */

import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { DEAL_HASHTAGS } from "../src/config/deals";
import { lightFactsSchema } from "../src/templates/schemas";
import { buildDeal } from "../src/formats/deal-watch/build";
import { dealLogRowFor } from "../src/formats/deal-watch/log";
import { partiesOf, validateDealData } from "../src/formats/deal-watch/schema";
import { checkDealDuplicate, markDealPublished, readDealLog, upsertDealLogRow, type DealLogRow } from "../src/lib/dealLog";

const FILES = {
  acquisition: "data/deals/sample-lumen-ledger.json",
  undisclosed: "data/deals/sample-fjord-signal.json",
  ipo: "data/deals/sample-corvid-pay.json",
} as const;
type Kind = keyof typeof FILES;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Data = any;
const load = (k: Kind): Data => JSON.parse(readFileSync(FILES[k], "utf8"));
const validate = (k: Kind, mutate: (d: Data) => void = () => {}) => {
  const d = load(k);
  mutate(d);
  return validateDealData(d, FILES[k]);
};
const build = (k: Kind, mutate?: (d: Data) => void) => buildDeal(validate(k, mutate));
const facts = (b: ReturnType<typeof buildDeal>) => b.post.slides.find((s) => s.template === "LightFacts")!.props as Data;
const hero = (b: ReturnType<typeof buildDeal>) => b.post.slides[0].props as Data;

test("samples build: slides, label and type · status highlight", () => {
  const a = build("acquisition");
  assert.deepEqual(a.post.slides.map((s) => s.template), ["DarkHero", "DarkStatement", "LightFacts", "LightText", "Outro"]);
  assert.equal(hero(a).label, "Deal watch");
  assert.equal(hero(a).highlight, "Acquisition · Announced");
  assert.equal(hero(build("undisclosed")).highlight, "Acquisition · Completed");
  assert.equal(hero(build("ipo")).highlight, "IPO · Listed");
  assert.equal(a.postId, "sample-deal-watch-lumen-ledger");
});

test("undisclosed value: no number on the facts slide or in the caption", () => {
  const b = build("undisclosed");
  const f = facts(b);
  assert.equal(f.figureText, "Undisclosed");
  assert.equal(f.money, undefined);
  assert.ok(!/\d/.test(f.figureText));
  assert.match(b.caption.text, /has completed the acquisition of Fjord Signal for an undisclosed amount\./);
  assert.ok(!/[$€£]\s?\d|\d\s?(M|B)\b/.test(b.caption.mainText), "no figure in the caption");
  // The template accepts only the word, never a typed figure, and never both.
  const base = { label: "Deal watch", facts: [{ label: "A", value: "B" }, { label: "C", value: "D" }], source: "S" };
  assert.ok(lightFactsSchema.safeParse({ ...base, figureText: "Undisclosed" }).success);
  assert.ok(!lightFactsSchema.safeParse({ ...base, figureText: "$5M" }).success);
  // No big number at all is allowed since STARTUP SPOTLIGHT (deal posts always set one, checked above), but a label alone is not.
  assert.ok(!lightFactsSchema.safeParse({ ...base, moneyLabel: "Deal value" }).success);
  assert.ok(!lightFactsSchema.safeParse({ ...base, figureText: "Undisclosed", money: { amount: 1, currency: "USD" } }).success);
  // {{value}} can't be used when nothing was disclosed.
  assert.throws(() => validate("undisclosed", (d) => (d.copy.headline = "{{acquirer}} buys {{target}} for [[{{value}}]]")), /undisclosed/);
});

test("figure-type label per deal type", () => {
  assert.equal(facts(build("acquisition")).moneyLabel, "Deal value");
  assert.equal(facts(build("undisclosed")).moneyLabel, "Deal value");
  assert.equal(facts(build("ipo")).moneyLabel, "Raised in IPO");
  assert.equal(facts(build("ipo", (d) => (d.value.figure = "valuation"))).moneyLabel, "Valuation");
  assert.equal(
    facts(build("ipo", (d) => ((d.value = "undisclosed"), (d.copy.headline = "{{company}} lists on [[Nasdaq Stockholm]]")))).moneyLabel,
    "Raised in IPO",
  );
  const spac = (d: Data) => {
    d.dealType = "spac";
    d.parties.spacName = "Northstar Acquisition Corp";
  };
  assert.equal(facts(build("ipo", spac)).moneyLabel, "Raised in SPAC deal");
  const secondary = (d: Data) => {
    d.dealType = "secondary-sale";
    d.parties = { company: d.parties.target, sellers: ["Early Fund I"], buyers: ["Growth Partners"] };
    d.value = { amount: 900000000, currency: "USD", figure: "valuation" };
    d.copy = { headline: "Investors buy into [[{{company}}]]" };
    d.status = "completed";
    delete d.expectedClose;
  };
  assert.equal(facts(build("acquisition", secondary)).moneyLabel, "Valuation");
  assert.match(build("acquisition", secondary).caption.mainText, /in a deal that values Lumen Ledger at \$900M/);
  // Mixing them up fails: an acquisition has a deal value, not a valuation or money raised.
  assert.throws(() => validate("acquisition", (d) => (d.value.figure = "valuation")), /valuation figure doesn't fit a acquisition/);
  assert.throws(() => validate("acquisition", (d) => (d.value.figure = "amountRaised")), /doesn't fit/);
});

test("status wording in the caption", () => {
  const cap = (k: Kind, mutate: (d: Data) => void) => build(k, mutate).caption.mainText;
  assert.match(build("acquisition").caption.mainText, /^Harborline has agreed to acquire Lumen Ledger for \$420M\. The deal is expected to close in Q1 2027\./);
  assert.match(cap("acquisition", (d) => (d.status = "pending-approval")), /has agreed to acquire Lumen Ledger for \$420M\. The deal is awaiting approval\./);
  const completed = (d: Data) => {
    d.status = "completed";
    delete d.expectedClose;
  };
  assert.match(cap("acquisition", completed), /^Harborline has completed the acquisition of Lumen Ledger for \$420M\./);
  assert.match(cap("acquisition", (d) => (completed(d), (d.status = "withdrawn"))), /has withdrawn from its planned acquisition of Lumen Ledger, a deal valued at \$420M\./);
  assert.match(cap("acquisition", (d) => (d.dealType = "merger")), /has agreed to merge with Lumen Ledger/);
  assert.match(build("ipo").caption.mainText, /^Corvid Pay has listed on Nasdaq Stockholm under the ticker CRVD, raising SEK 1\.2B in its IPO\./);
  const announcedIpo = (d: Data) => {
    d.status = "announced";
    delete d.listingDate;
  };
  assert.match(cap("ipo", announcedIpo), /has announced plans to list on Nasdaq Stockholm under the ticker CRVD, aiming to raise SEK 1\.2B\./);
  assert.match(cap("ipo", (d) => (announcedIpo(d), (d.status = "withdrawn"))), /has withdrawn its planned IPO on Nasdaq Stockholm\./);
  // Status rules per type.
  assert.throws(() => validate("acquisition", (d) => (d.status = "listed")), /not a status for acquisition/);
  assert.throws(() => validate("ipo", (d) => delete d.listingDate), /listingDate/);
  assert.throws(() => validate("acquisition", (d) => (d.status = "completed")), /expectedClose doesn't apply/);
});

test("fact rows depend on the deal type", () => {
  assert.deepEqual(facts(build("acquisition")).facts.map((r: Data) => r.label), ["Acquirer", "Target", "Status", "Announced", "Expected close"]);
  assert.deepEqual(facts(build("ipo")).facts.map((r: Data) => r.label), ["Exchange", "Ticker", "Status", "Listing date"]);
  assert.throws(() => validate("ipo", (d) => (d.parties.acquirer = { name: "X", hq: { city: "A", country: "B" } })), /parties\.acquirer is not used for ipo/);
  assert.throws(() => build("ipo", (d) => (d.copy.headline = "{{acquirer}} lists [[{{company}}]]")), /unknown placeholder \{\{acquirer\}\}/);
  assert.throws(() => build("acquisition", (d) => (d.copy.headline = "Harborline buys {{target}} for [[$420M]]")), /hand-typed figure/);
});

test("completed deals: Completed row with the stated date, Announced kept", () => {
  const rows = (b: ReturnType<typeof buildDeal>) => facts(b).facts.map((r: Data) => `${r.label}: ${r.value}`);
  assert.deepEqual(rows(build("undisclosed")), [
    "Acquirer: Kestrel Security",
    "Target: Fjord Signal",
    "Status: Completed",
    "Announced: 14 Oct 2026",
    "Completed: 7 Dec 2026",
  ]);
  // No stated completion date → no Completed row (never guessed).
  assert.ok(!rows(build("undisclosed", (d) => delete d.completedDate)).some((r: string) => r.startsWith("Completed:")));
  // Sample post date follows the latest deal date.
  assert.equal(build("undisclosed").postDate, "2026-12-07");
  // Only for completed deals, not before the announcement, with a real source.
  assert.throws(() => validate("acquisition", (d) => (d.completedDate = { date: "2026-12-09", source: 0 })), /only for status "completed"/);
  assert.throws(() => validate("undisclosed", (d) => (d.completedDate.date = "2026-10-01")), /before announcedDate/);
  assert.throws(() => validate("undisclosed", (d) => (d.completedDate.source = 3)), /Source index 3/);
  // A completed secondary sale also gets the row.
  const secondary = build("undisclosed", (d) => {
    d.dealType = "secondary-sale";
    d.parties = { company: d.parties.target, sellers: ["Early Fund I"], buyers: ["Growth Partners"] };
    d.copy = { headline: "Investors buy into [[{{company}}]]" };
  });
  assert.equal(facts(secondary).facts.at(-1).label, "Completed");
});

test("cross-border deals list both regions", () => {
  const b = build("acquisition");
  const f = facts(b);
  assert.deepEqual(f.chips, ["Fintech", "North America", "Europe"]);
  assert.ok(b.caption.hashtags.includes("#NorthAmericanStartups") && b.caption.hashtags.includes("#EuropeanStartups"));
  assert.ok(b.caption.hashtags.length >= DEAL_HASHTAGS.min && b.caption.hashtags.length <= DEAL_HASHTAGS.max);
  assert.equal(b.caption.hashtags[0], "#MergersAndAcquisitions");
  assert.ok(b.caption.hashtags.includes("#Exit"));
  // Established / listed companies: no startup tags (#Exit, #VentureCapital, #…Startups).
  const established = build("acquisition", (d) => (d.startupExit = false)).caption.hashtags;
  assert.ok(!established.some((t) => /Exit|VentureCapital|Startups/.test(t)), established.join(" "));
  assert.ok(established.length >= DEAL_HASHTAGS.min);
  assert.equal(dealLogRowFor(validate("acquisition"), b).regions, "north-america; europe");
  assert.throws(() => validate("acquisition", (d) => (d.tags.region = ["europe", "europe"])), /Duplicate region/);
  assert.throws(() => validate("acquisition", (d) => (d.tags.region = ["europe", "north-america", "middle-east"])));
});

test('"reportedly" rule', () => {
  const mediaOnly = (d: Data) => {
    d.sources = [d.sources[1]];
    d.context.whyItMattersSource = 0;
    d.context.rationale.source = 0;
    d.expectedClose.source = 0;
  };
  assert.throws(() => validate("acquisition", mediaOnly), /official/);
  assert.throws(() => validate("acquisition", (d) => (mediaOnly(d), (d.reported = true))), /reportedly/);
  const b = build("acquisition", (d) => {
    mediaOnly(d);
    d.reported = true;
    d.copy.headline = "{{acquirer}} reportedly to acquire {{target}} for [[{{value}}]]";
  });
  assert.match(b.caption.mainText, /^Harborline has reportedly agreed to acquire Lumen Ledger/);
  assert.equal(facts(b).facts.find((r: Data) => r.label === "Reported")?.value, "8 Dec 2026");
});

const row = (over: Partial<DealLogRow>): DealLogRow => ({
  date: "2026-12-08",
  announced_date: "2026-12-08",
  deal_type: "acquisition",
  parties: "Harborline; Lumen Ledger",
  value: "420000000",
  currency: "USD",
  figure_type: "dealValue",
  deal_status: "announced",
  regions: "north-america; europe",
  sectors: "fintech; saas",
  source_name: "Harborline press release",
  source_url: "https://example.com/harborline/lumen-ledger",
  post_id: "2026-12-08-deal-watch-lumen-ledger",
  status: "rendered",
  published_date: "",
  ...over,
});

test("duplicate rule: same parties + type within 180 days, unless isUpdate", () => {
  const d = validate("acquisition");
  const rows = [row({})];
  const cand = (over: Partial<Parameters<typeof checkDealDuplicate>[1]> = {}) => ({
    postId: "2027-03-01-deal-watch-lumen-ledger",
    dealType: d.dealType,
    parties: partiesOf(d),
    announcedDate: "2027-03-01",
    ...over,
  });
  assert.throws(() => checkDealDuplicate(rows, cand()), /DealDuplicate|Duplicate/);
  // Order, case and punctuation of party names don't matter.
  assert.throws(() => checkDealDuplicate(rows, cand({ parties: ["LUMEN LEDGER", "Harborline."] })), /Duplicate/);
  // A status change is a valid update.
  assert.equal(checkDealDuplicate(rows, cand({ isUpdate: true, updateReason: "Deal completed" })).length, 1);
  assert.throws(() => checkDealDuplicate(rows, cand({ isUpdate: true })), /Duplicate/);
  // Outside 180 days, other deal type, other parties, or a re-render of the same post: not a duplicate.
  assert.equal(checkDealDuplicate(rows, cand({ announcedDate: "2027-06-07" })).length, 0);
  assert.equal(checkDealDuplicate(rows, cand({ dealType: "merger" })).length, 0);
  assert.equal(checkDealDuplicate(rows, cand({ parties: ["Harborline", "Other Co"] })).length, 0);
  assert.equal(checkDealDuplicate(rows, cand({ postId: rows[0].post_id })).length, 0);
  // Data files: isUpdate needs a reason.
  assert.throws(() => validate("acquisition", (x) => (x.isUpdate = true)), /updateReason/);
});

test("deal log: upsert, published status kept on re-render, markDealPublished", () => {
  const path = join(mkdtempSync(join(tmpdir(), "deal-log-")), "deal-log.csv");
  assert.equal(upsertDealLogRow(path, row({})), "appended");
  const published = markDealPublished(path, row({}).post_id, "2026-12-09");
  assert.equal(published.status, "published");
  assert.throws(() => markDealPublished(path, row({}).post_id, "2026-12-10"), /already marked published/);
  assert.equal(upsertDealLogRow(path, row({ deal_status: "completed" })), "replaced");
  const [r] = readDealLog(path);
  assert.equal(r.status, "published");
  assert.equal(r.published_date, "2026-12-09");
  assert.equal(r.deal_status, "completed");
  // Undisclosed values log as empty value + figure_type undisclosed.
  const u = dealLogRowFor(validate("undisclosed"), build("undisclosed"));
  assert.equal(u.value, "");
  assert.equal(u.figure_type, "undisclosed");
  assert.equal(u.parties, "Kestrel Security; Fjord Signal");
});
