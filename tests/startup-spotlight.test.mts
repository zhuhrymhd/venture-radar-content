/**
 * STARTUP SPOTLIGHT tests (node:test via tsx): missing / stale hook fails,
 * unattributed superlatives fail (attributed quotes pass), company-only claims
 * must be attributed, an independent source is required, disclosure line on the
 * Outro and in the caption when relationship = true (paid placements fail),
 * LightFacts without a BigNumber, 12-month duplicate rule, caption word range,
 * funding-alert link, spotlight log + log:published routing.
 * Temp files and sample fixtures only; never touches data/spotlight-log.csv.
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { SPOTLIGHT_CAPTION_WORDS } from "../src/config/spotlight";
import { buildSpotlight, factRows } from "../src/formats/startup-spotlight/build";
import { businessParagraph } from "../src/formats/startup-spotlight/caption";
import { checkFundingAlertLink, spotlightLogRowFor } from "../src/formats/startup-spotlight/log";
import { validateSpotlightData } from "../src/formats/startup-spotlight/schema";
import { lightFactsSchema } from "../src/templates/schemas";
import { readLog } from "../src/lib/fundingLog";
import {
  checkSpotlightDuplicate,
  markSpotlightPublished,
  readSpotlightLog,
  upsertSpotlightLogRow,
  type SpotlightLogRow,
} from "../src/lib/spotlightLog";

const FILES = {
  total: "data/spotlights/sample-lumora-health.json",
  noTotal: "data/spotlights/sample-sabkha-labs.json",
} as const;
type Kind = keyof typeof FILES;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Data = any;
const load = (k: Kind): Data => JSON.parse(readFileSync(FILES[k], "utf8"));
const validate = (k: Kind, mutate: (d: Data) => void = () => {}) => {
  const d = load(k);
  mutate(d);
  return validateSpotlightData(d, FILES[k]);
};
const build = (k: Kind, mutate?: (d: Data) => void) => buildSpotlight(validate(k, mutate));
const slide = (b: ReturnType<typeof buildSpotlight>, template: string) => b.post.slides.find((s) => s.template === template)!.props as Data;
const rows = (b: ReturnType<typeof buildSpotlight>) => slide(b, "LightFacts").facts.map((r: Data) => `${r.label}: ${r.value}`);

test("samples build: label, hook highlight, How it works, Founders (only with backgrounds), Analysis, max 7 slides", () => {
  const b = build("total");
  assert.deepEqual(
    b.post.slides.map((s) => s.template),
    ["DarkHero", "DarkStatement", "LightText", "LightFacts", "LightFacts", "LightText", "Outro"],
  );
  assert.equal((b.post.slides[4].props as Data).label, "Founders");
  assert.deepEqual(
    build("noTotal").post.slides.map((s) => s.template),
    ["DarkHero", "DarkStatement", "LightText", "LightFacts", "LightText", "Outro"],
  );
  assert.ok(b.post.slides.length <= 7);
  assert.equal(slide(b, "DarkHero").label, "Startup spotlight");
  assert.equal(slide(b, "DarkHero").headline, "Meet Lumora Health, the software [[putting urgent scans first]]");
  assert.equal(slide(b, "DarkHero").highlight, "Series A, December 2026");
  assert.equal(slide(b, "DarkStatement").body, load("total").problem.text);
  const how = b.post.slides[2].props as Data;
  assert.equal(how.label, "How it works");
  assert.equal(how.kind, "context");
  assert.equal((b.post.slides[5].props as Data).label, "Analysis");
  assert.equal(b.postId, "sample-startup-spotlight-lumora-health");
});

test("missing or stale hook fails; funding hooks come from the round", () => {
  assert.throws(() => validate("total", (d) => delete d.hook), /hook/);
  // Older than 30 days before the post date (the file date).
  const old = load("noTotal");
  old.sample = false;
  assert.throws(() => validateSpotlightData(old, "data/spotlights/2027-01-20-sabkha-labs.json"), /46 days old; it must be within 30 days/);
  assert.doesNotThrow(() => validateSpotlightData(old, "data/spotlights/2026-12-11-sabkha-labs.json"));
  // Non-funding hooks need a sentence; funding hooks build it from funding.lastRound.
  assert.throws(() => validate("noTotal", (d) => delete d.hook.text), /needs text/);
  assert.throws(() => validate("total", (d) => (d.hook.text = "Lumora raised a round.")), /"funding" hook has no text/);
  assert.throws(() => validate("total", (d) => (d.hook.date = "2026-12-01")), /must be the round's date/);
  assert.throws(() => validate("noTotal", (d) => ((d.hook.type = "funding"), delete d.hook.text, delete d.funding)), /needs funding.lastRound/);
  assert.match(build("total").caption.text, /Lumora Health raised €28M in a Series A round led by Brightwater Ventures on 2 Dec 2026\./);
  // No typed figures in the hook or the copy.
  assert.throws(() => build("total", (d) => (d.hook.highlight = "€28M Series A")), /hand-typed figure/);
  assert.throws(() => build("total", (d) => (d.copy.headline = "Meet {{company}}, now [[€36M]] raised")), /hand-typed figure/);
});

test("unattributed superlatives fail; attributed quotes and plain ordinals pass", () => {
  assert.throws(() => build("total", (d) => (d.copy.headline = "Meet {{company}}, the [[leading]] triage startup")), /unattributed superlatives[\s\S]*leading/);
  for (const phrase of ["the best triage tool", "the first company to", "the only platform", "a unique approach", "world-class radiology", "Europe's fastest-growing startup"]) {
    assert.throws(
      () => build("total", (d) => (d.context.whyWatch.body = `Lumora Health is ${phrase} worth watching here.`)),
      /CopyGuard|banned words/,
      phrase,
    );
  }
  // Inside an attributed quote it is allowed (and the claim is attributed).
  assert.doesNotThrow(() =>
    build("total", (d) => (d.solution.text = '"We are the only triage tool hospitals need," CEO Eva Janssen said.')),
  );
  // An unattributed quote still fails.
  assert.throws(() => build("total", (d) => (d.context.whyWatch.body = 'Hospitals call it "the best triage tool" in Europe.')), /quote has no attribution/);
  // Plain ordinals are fine.
  assert.doesNotThrow(() => build("noTotal", (d) => (d.hook.text = "Al Waha Utilities said it signed its first network-wide contract with Sabkha Labs.")));
});

test("company-only claims must be attributed; one independent source is required", () => {
  assert.throws(
    () => validate("total", (d) => (d.solution.text = "Its software flags urgent chest X-rays to read first.")),
    /comes only from the company's own source \(Lumora Health press release\): attribute it/,
  );
  // Backed by an independent source, no attribution is needed.
  assert.doesNotThrow(() =>
    validate("total", (d) => ((d.solution.text = "Its software flags urgent chest X-rays to read first."), (d.solution.source = 1))),
  );
  assert.throws(() => validate("total", (d) => (d.sources = d.sources.map((s: Data) => ({ ...s, type: "company" })))), /independent source/);
  // Customers named only by the company are attributed in the caption.
  const customers = (source: number) => businessParagraph(validate("noTotal", (d) => (d.traction = { customers: { names: ["Al Waha Utilities"], source } })));
  assert.match(customers(0), /Customers named by the company include Al Waha Utilities\./);
  assert.match(customers(1), /Customers include Al Waha Utilities\./);
  // Competitors only with a source, named after it.
  const comp = build("total", (d) => (d.context.competitors = { names: ["Scanwise"], source: 2 }));
  assert.match(comp.caption.text, /Health Systems Review names Scanwise as competitors\./);
});

test("disclosure: on the Outro and in the caption only when relationship = true; paid placements fail", () => {
  const withRel = build("noTotal");
  const outro = slide(withRel, "Outro");
  assert.equal(outro.disclosure, "Roads2Rome advised Sabkha Labs on its 2026 seed round.");
  assert.match(withRel.caption.text, /\n\nDisclosure: Roads2Rome advised Sabkha Labs on its 2026 seed round\.\n\nSources:/);
  const without = build("total");
  assert.equal(slide(without, "Outro").disclosure, undefined);
  assert.ok(!/Disclosure/.test(without.caption.text));
  assert.throws(() => validate("noTotal", (d) => delete d.disclosure.text), /relationship: true needs the disclosure text/);
  assert.throws(() => validate("total", (d) => (d.disclosure.text = "Roads2Rome advised Lumora.")), /only for relationship: true/);
  assert.throws(() => validate("noTotal", (d) => (d.disclosure.text = "Sabkha Labs paid Roads2Rome for this feature.")), /Paid placements are not allowed/);
  assert.throws(() => validate("noTotal", (d) => (d.disclosure.text = "Sponsored by Roads2Rome.")), /Paid placements are not allowed/);
  assert.throws(() => validate("noTotal", (d) => (d.disclosure.text = "We advised the company.")), /Name who has the relationship/);
  assert.throws(() => validate("total", (d) => delete d.disclosure), /disclosure/);
  // Our own brands appear only in the disclosure.
  assert.throws(() => validate("total", (d) => (d.context.whyWatch.body = "VentureFit Lens rates it highly.")), /appear only in disclosure.text/);
});

test("LightFacts with and without a BigNumber", () => {
  const withTotal = slide(build("total"), "LightFacts");
  assert.deepEqual(withTotal.money, { amount: 36000000, currency: "EUR" });
  assert.equal(withTotal.moneyLabel, "Raised to date");
  // With a Founders slide the founders and team size move there.
  assert.deepEqual(rows(build("total")), [
    "Founded: 2022",
    "HQ: Utrecht, Netherlands",
    "Last round: Series A · €28M · Dec 2026",
    "Markets: Netherlands, Germany, Belgium",
  ]);
  const noTotal = slide(build("noTotal"), "LightFacts");
  assert.equal(noTotal.money, undefined);
  assert.equal(noTotal.figureText, undefined);
  assert.equal(noTotal.moneyLabel, undefined);
  assert.deepEqual(rows(build("noTotal")), [
    "Founded: 2023",
    "HQ: Abu Dhabi, United Arab Emirates",
    "Founders: Mariam Al Nuaimi (CEO), Karim Haddad (CTO)",
    "Last round: Seed · $3M · Apr 2026",
    "Raised to date: Not disclosed",
    "Markets: United Arab Emirates, Oman",
    "Team: 22 employees, per the company",
  ]);
  // No funding at all: no round row, "Not disclosed", and the caption says so.
  const none = build("noTotal", (d) => delete d.funding);
  assert.ok(rows(none).includes("Raised to date: Not disclosed"));
  assert.ok(!rows(none).some((r: string) => r.startsWith("Last round")));
  assert.match(none.caption.text, /It has not disclosed any outside funding\./);
  // Template schema: a big-number label needs a big number; money and figureText never together.
  const base = { label: "Startup spotlight", facts: [{ label: "A", value: "B" }, { label: "C", value: "D" }], source: "S" };
  assert.ok(lightFactsSchema.safeParse(base).success);
  assert.ok(!lightFactsSchema.safeParse({ ...base, moneyLabel: "Raised to date" }).success);
  assert.ok(!lightFactsSchema.safeParse({ ...base, money: { amount: 1, currency: "EUR" }, figureText: "Undisclosed" }).success);
  // Total must include the last round.
  assert.throws(() => validate("total", (d) => (d.funding.totalRaised.amount = 20000000)), /must include it/);
});

test("Founders slide: only when a background is sourced; team size there, else on the facts slide", () => {
  const founders = (b: ReturnType<typeof buildSpotlight>) =>
    b.post.slides.filter((s) => s.template === "LightFacts").map((s) => s.props as Data).find((p) => /^Founder/.test(p.label));
  const f = founders(build("total"));
  assert.deepEqual(f.facts.map((r: Data) => `${r.label}: ${r.value}`), ["CEO: Eva Janssen, a former radiologist", "CTO: Tomas Brandt", "Team: 45 employees, per the company"]);
  assert.equal(f.money, undefined);
  assert.match(f.source, /Lumora Health press release/);
  assert.equal(founders(build("noTotal")), undefined);
  // Backgrounds only with a valid source; long roles move into the value; one founder still gets 2 rows.
  assert.throws(() => validate("total", (d) => (d.company.founders[0].background.source = 9)), /out of range/);
  const solo = founders(
    build("total", (d) => {
      d.company.founders = [{ name: "Eva Janssen", role: "Co-founder and chief executive", background: { text: "a former radiologist", source: 0 } }];
      delete d.company.employees;
    }),
  );
  assert.equal(solo.label, "Founder");
  assert.deepEqual(solo.facts.map((r: Data) => `${r.label}: ${r.value}`), ["Co-founder: Eva Janssen (Co-founder and chief executive), a former radiologist", "Founded: 2022"]);
  // Without a Founders slide, a full facts slide can't take the team row too.
  assert.throws(() => factRows(validate("noTotal", (d) => (d.traction = { customers: { names: ["Al Waha Utilities"], source: 1 } }))), /would have 8 rows \(max 7\)/);
  // Max 7 slides with every optional slide.
  assert.ok(build("total").post.slides.length <= 7);
});

test("caption: 50–120 words, facts first, attributed claims, Our read last", () => {
  for (const k of Object.keys(FILES) as Kind[]) {
    const c = build(k).caption;
    assert.ok(c.words >= SPOTLIGHT_CAPTION_WORDS.min && c.words <= SPOTLIGHT_CAPTION_WORDS.max, `${k}: ${c.words} words`);
    const paras = c.mainText.split("\n\n");
    assert.equal(paras.length, 3);
    assert.match(paras[2], /^Our read: /);
    assert.ok(c.hashtags.length >= 5 && c.hashtags.length <= 8);
    assert.equal(c.hashtags[0], "#StartupSpotlight");
  }
  // Profiles may pass 100 words (Sabkha Labs is at 120), but not 120.
  assert.ok(build("noTotal").caption.words > 100);
  assert.throws(
    () => build("noTotal", (d) => (d.context.whyWatch.body += " Water utilities also renew long contracts with suppliers that prove savings.")),
    /has 1\d\d words; it must be 50–120/,
  );
  assert.match(build("total").caption.text, /Lumora's software flags urgent X-rays to read first, the company says\./);
  // Founders by name and role only: backgrounds and team size are on the slides.
  assert.match(build("total").caption.text, /Founded in 2022 by CEO Eva Janssen and CTO Tomas Brandt, Lumora Health is based in Utrecht, the Netherlands\./);
  for (const k of Object.keys(FILES) as Kind[]) assert.ok(!/radiologist\)|employees/.test(build(k).caption.mainText), k);
});

test("funding-alert link must match the funding log", () => {
  const log = readLog("data/samples/week-in-vc/funding-log.csv");
  assert.equal(checkFundingAlertLink(validate("total"), log, "fixture")?.post_id, "sample-funding-alert-lumora-health");
  assert.throws(
    () => checkFundingAlertLink(validate("total", (d) => ((d.funding.lastRound.amount.amount = 30000000), (d.funding.totalRaised.amount = 40000000))), log, "fixture"),
    /doesn't match the linked funding alert[\s\S]*amount 28000000 EUR ≠ 30000000 EUR/,
  );
  assert.throws(
    () => checkFundingAlertLink(validate("total", (d) => (d.funding.lastRound.fundingAlert = "sample-funding-alert-nobody")), log, "fixture"),
    /is not in fixture/,
  );
  assert.equal(checkFundingAlertLink(validate("noTotal"), log, "fixture"), null);
});

const logRow = (over: Partial<SpotlightLogRow>): SpotlightLogRow => ({
  date: "2026-06-01",
  company: "Lumora Health",
  hook_type: "launch",
  regions: "europe",
  sectors: "healthtech; ai",
  source_name: "Lumora Health press release",
  source_url: "https://example.com/lumora-health/launch",
  post_id: "2026-06-01-startup-spotlight-lumora-health",
  status: "published",
  published_date: "2026-06-01",
  ...over,
});

test("duplicate rule: the same company within 12 months, unless isUpdate", () => {
  const log = [logRow({})];
  const cand = (over: Partial<Parameters<typeof checkSpotlightDuplicate>[1]> = {}) => ({
    postId: "2026-12-11-startup-spotlight-lumora-health",
    company: "Lumora Health",
    postDate: "2026-12-11",
    ...over,
  });
  assert.throws(() => checkSpotlightDuplicate(log, cand()), /already spotlighted within 365 days/);
  assert.throws(() => checkSpotlightDuplicate(log, cand({ company: "LUMORA-HEALTH" })), /already spotlighted/);
  // isUpdate needs a reason.
  assert.equal(checkSpotlightDuplicate(log, cand({ isUpdate: true, updateReason: "Acquired by a listed group" })).length, 1);
  assert.throws(() => checkSpotlightDuplicate(log, cand({ isUpdate: true })), /already spotlighted/);
  // After 12 months, another company, or a re-render of the same post: fine.
  assert.equal(checkSpotlightDuplicate(log, cand({ postDate: "2027-06-02" })).length, 0);
  assert.equal(checkSpotlightDuplicate(log, cand({ company: "Sabkha Labs" })).length, 0);
  assert.equal(checkSpotlightDuplicate(log, cand({ postId: log[0].post_id })).length, 0);
  assert.throws(() => validate("total", (d) => (d.isUpdate = true)), /updateReason/);
});

test("spotlight log: row, upsert keeps published status, log:published routing", () => {
  const dir = mkdtempSync(join(tmpdir(), "spotlight-log-"));
  const path = join(dir, "spotlight-log.csv");
  const r = spotlightLogRowFor(validate("noTotal"), build("noTotal"));
  assert.equal(r.hook_type, "customer");
  assert.equal(r.source_name, "Al Waha Utilities announcement");
  assert.equal(r.regions, "middle-east");
  assert.equal(upsertSpotlightLogRow(path, r), "appended");
  assert.equal(markSpotlightPublished(path, r.post_id, "2026-12-06").status, "published");
  assert.equal(upsertSpotlightLogRow(path, { ...r, sectors: "climate" }), "replaced");
  assert.equal(readSpotlightLog(path)[0].status, "published");
  const path2 = join(dir, "spotlight-log-2.csv");
  upsertSpotlightLogRow(path2, { ...r, post_id: "2026-12-05-startup-spotlight-sabkha-labs", date: "2026-12-05" });
  const out = execFileSync(
    "node_modules/.bin/tsx",
    ["scripts/log.mts", "published", "2026-12-05-startup-spotlight-sabkha-labs", "--date=2026-12-06", `--log=${path2}`],
    { encoding: "utf8" },
  );
  assert.match(out, /marked published on 2026-12-06/);
  assert.equal(readSpotlightLog(path2)[0].published_date, "2026-12-06");
});
