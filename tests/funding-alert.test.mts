/**
 * FUNDING ALERT tests (node:test via tsx): data validation, caption rules,
 * copy guard, duplicate check, "reportedly" rule, conditional slides, hashtags.
 * Uses temp files only; never touches data/funding-log.csv.
 */

import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { FUNDING_HASHTAGS, REGION_IDS, REGIONS, STAGE_IDS, STAGES } from "../src/config/funding";
import { SECTOR_IDS, SECTORS } from "../src/config/sectors";
import { buildFundingAlert } from "../src/formats/funding-alert/build";
import { CAPTION_WORDS } from "../src/formats/funding-alert/caption";
import { selectHashtags } from "../src/formats/funding-alert/hashtags";
import { validateFundingData } from "../src/formats/funding-alert/schema";
import { checkCopy } from "../src/lib/copyGuard";
import { checkDuplicate, markPublished, readLog, upsertLogRow, writeLog, type LogRow } from "../src/lib/fundingLog";

const SAMPLE_FILE = "data/funding/sample-northwind-ai.json";
const sample = () => JSON.parse(readFileSync(SAMPLE_FILE, "utf8"));
type Data = ReturnType<typeof sample>;

const build = (mutate: (d: Data) => void = () => {}, file = SAMPLE_FILE) => {
  const d = sample();
  mutate(d);
  return buildFundingAlert(validateFundingData(d, file));
};
const templates = (mutate?: (d: Data) => void) => build(mutate).post.slides.map((s) => s.template);
const throwsWith = (fn: () => unknown, ...includes: string[]) =>
  assert.throws(fn, (e: Error) => {
    for (const s of includes) assert.ok(e.message.includes(s), `message lacks "${s}":\n${e.message}`);
    return true;
  });

// --- Sample + conditional slides -----------------------------------------------------

test("sample builds a valid 5-slide carousel with a computed headline", () => {
  const b = build();
  assert.equal(b.postId, "sample-funding-alert-northwind-ai");
  assert.deepEqual(templates(), ["DarkHero", "DarkStatement", "LightFacts", "LightText", "Outro"]);
  const hero = b.post.slides[0];
  assert.equal(hero.template, "DarkHero");
  if (hero.template === "DarkHero") {
    assert.equal(hero.props.headline, "Northwind AI raises [[€25M]] to automate freight paperwork");
    assert.equal(hero.props.highlight, "Series A");
  }
  const facts = b.post.slides[2];
  if (facts.template === "LightFacts") {
    assert.deepEqual(facts.props.facts.map((f) => f.label), ["Company", "Lead investor", "Investors", "HQ", "Announced"]);
    assert.deepEqual(facts.props.money, { amount: 25_000_000, currency: "EUR" });
  }
});

test("conditional slides: statement and analysis are optional", () => {
  const noStatement = (d: Data) => {
    delete d.copy.statement;
    delete d.copy.highlight;
  };
  const noAnalysis = (d: Data) => delete d.context.analysis;
  assert.deepEqual(templates(noStatement), ["DarkHero", "LightFacts", "LightText", "Outro"]);
  assert.deepEqual(templates(noAnalysis), ["DarkHero", "DarkStatement", "LightFacts", "Outro"]);
  assert.deepEqual(templates((d) => (noStatement(d), noAnalysis(d))), ["DarkHero", "LightFacts", "Outro"]);
  throwsWith(() => build((d) => delete d.copy.highlight), "copy.statement needs copy.highlight");
});

// --- Caption ------------------------------------------------------------------------

test("caption: headline without markup, Our read, sources, 50–100 words", () => {
  const { caption } = build();
  const lines = caption.text.split("\n");
  assert.equal(lines[0], "Northwind AI raises €25M to automate freight paperwork");
  assert.ok(!caption.text.includes("[["));
  assert.match(caption.text, /\n\nOur read: Tighter EU customs rules/);
  assert.match(caption.text, /\n\nSources: Northwind AI press release; Freight Tech Weekly\n/);
  assert.ok(!caption.text.includes("https://"), "URLs stay in the data file");
  assert.ok(caption.words >= CAPTION_WORDS.min && caption.words <= CAPTION_WORDS.max, `${caption.words} words`);
});

test("caption word count is enforced (too short and too long fail)", () => {
  throwsWith(
    () =>
      build((d) => {
        delete d.context.useOfFunds;
        delete d.context.analysis;
        d.context.whyItMatters = "Freight checks matter.";
      }),
    "Caption main text has",
    "it must be 50–100",
  );
  throwsWith(
    () =>
      build((d) => {
        d.context.analysis.body =
          "Tighter EU customs rules make automation a budget line, not a nice-to-have, and we expect forwarders of every size to spend more on software that checks documents, flags gaps and keeps cargo moving across borders without manual rework, especially as carriers push data standards and customs agencies digitise their own processes over the next few years.";
      }),
    "Caption main text has",
    "Shorten",
  );
});

// --- Copy guard ---------------------------------------------------------------------

test("copy guard: banned words fail unless inside an attributed quote", () => {
  throwsWith(() => build((d) => (d.context.analysis.body = "A disruptive shift for forwarders.")), "disruptive", "not quoted");
  throwsWith(() => build((d) => (d.copy.headline = "{{company}} raises [[{{amount}}]] for game-changing freight software")), "copy.headline", "game-changing");
  throwsWith(() => build((d) => (d.context.whyItMatters = 'Forwarders call it "a revolutionary tool."')), "quote has no attribution");
  // Attributed quotes are allowed.
  build((d) => (d.context.whyItMatters = '"This is a game-changing step for forwarders," said CEO Jane Doe.'));
  assert.deepEqual(checkCopy({ t: 'Jane Doe said: "It is unbelievable."' }), []);
  assert.deepEqual(checkCopy({ t: '"It is unbelievable" — Jane Doe, CEO' }), []);
  assert.equal(checkCopy({ t: "Unbelievable growth and a huge round." }).length, 2);
});

test("typed figures in copy are rejected (use {{amount}})", () => {
  throwsWith(() => build((d) => (d.copy.headline = "Northwind AI raises [[€25M]] to automate freight paperwork")), "hand-typed figure", "{{amount}}");
});

// --- "reportedly" rule + sources -----------------------------------------------------

test('reported rounds: headline must say "reportedly"; official source not required', () => {
  const reported = (d: Data) => {
    d.round.status = "reported";
    d.sources = d.sources.filter((s: { type: string }) => s.type === "media");
  };
  throwsWith(() => build(reported), 'must say "reportedly"');
  const b = build((d) => {
    reported(d);
    d.copy.headline = "{{company}} reportedly raises [[{{amount}}]] for freight software";
  });
  assert.match(b.caption.text, /has reportedly raised €25M/);
  const facts = b.post.slides.find((s) => s.template === "LightFacts");
  assert.ok(facts?.template === "LightFacts" && facts.props.facts.some((f) => f.label === "Reported"));
});

test("confirmed rounds need an official source", () => {
  throwsWith(() => build((d) => (d.sources = d.sources.filter((s: { type: string }) => s.type === "media"))), '"official" source');
});

test("data validation: file name, sample flag, oneLiner, sectors", () => {
  throwsWith(() => build(() => {}, "data/funding/2026-12-09-northwind.json"), "doesn't match the company name");
  throwsWith(() => build(() => {}, "data/funding/2026-12-09-northwind-ai.json"), '"sample": true is only allowed');
  throwsWith(() => build(() => {}, "data/funding/northwind-ai.json"), "must be <YYYY-MM-DD>-<company-slug>.json");
  throwsWith(() => build((d) => (d.company.oneLiner = "Automates paperwork.")), "start lowercase", "no final punctuation");
  throwsWith(() => build((d) => (d.tags.sector = ["quantum-vibes"])), "tags.sector");
  throwsWith(() => build((d) => (d.isUpdate = true)), "updateReason");
});

test("whyItMatters must be backed by a source (whyItMattersSource)", () => {
  throwsWith(() => build((d) => delete d.context.whyItMattersSource), "whyItMattersSource", "add the source", "context.analysis");
  throwsWith(() => build((d) => (d.context.whyItMattersSource = 5)), "whyItMattersSource is 5", "2 entries");
  build((d) => (d.context.whyItMattersSource = 1));
});

// --- Duplicate check + log ----------------------------------------------------------

const row = (over: Partial<LogRow> = {}): LogRow => ({
  date: "2026-11-20",
  announced_date: "2026-11-20",
  company: "Northwind AI",
  stage: "series-a",
  amount: "25000000",
  currency: "EUR",
  lead_investors: "Harbor Lane Capital",
  investors: "Harbor Lane Capital; Fjord Seed",
  region: "europe",
  sectors: "logistics; ai",
  one_liner: "automates customs paperwork for freight forwarders",
  source_url: "https://example.com/x",
  source_name: "Northwind AI press release",
  post_id: "2026-11-20-funding-alert-northwind-ai",
  status: "rendered",
  published_date: "",
  ...over,
});
const candidate = { postId: "2026-12-10-funding-alert-northwind-ai", company: "Northwind AI", stage: "series-a", announcedDate: "2026-12-09" };

test("duplicate check: same company + stage within 90 days fails unless isUpdate", () => {
  throwsWith(() => checkDuplicate([row()], candidate), "Duplicate", "isUpdate");
  throwsWith(() => checkDuplicate([row({ company: "NorthWind A.I." })], candidate), "Duplicate");
  assert.deepEqual(checkDuplicate([row({ announced_date: "2026-08-01" })], candidate), []); // 130 days
  assert.deepEqual(checkDuplicate([row({ stage: "seed" })], candidate), []);
  assert.deepEqual(checkDuplicate([row({ post_id: candidate.postId })], candidate), []); // re-render of the same post
  assert.equal(checkDuplicate([row()], { ...candidate, isUpdate: true, updateReason: "Round extended" }).length, 1);
  throwsWith(() => checkDuplicate([row()], { ...candidate, isUpdate: true }), "Duplicate"); // no reason
});

test("funding log: CSV round-trip, append and replace by post id", () => {
  const path = join(mkdtempSync(join(tmpdir(), "tvr-log-")), "log.csv");
  writeLog(path, []);
  const tricky = 'Harbor Lane, "HL" Capital; Lumen'; // commas and quotes survive the CSV round-trip
  assert.equal(upsertLogRow(path, row({ lead_investors: tricky })), "appended");
  assert.equal(upsertLogRow(path, row({ post_id: "other" })), "appended");
  assert.equal(upsertLogRow(path, row({ lead_investors: tricky, amount: "26000000" })), "replaced");
  const rows = readLog(path);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].lead_investors, tricky);
  assert.equal(rows[0].amount, "26000000");
  writeFileSync(path, "date,company\n2026-01-01,X\n");
  throwsWith(() => readLog(path), "missing column");
});

test("funding log status: rendered → published, kept on re-render, duplicates count both", () => {
  const path = join(mkdtempSync(join(tmpdir(), "tvr-log-")), "log.csv");
  writeLog(path, [row()]);
  assert.equal(readLog(path)[0].status, "rendered");
  const marked = markPublished(path, row().post_id, "2026-11-21");
  assert.equal(marked.status, "published");
  assert.equal(readLog(path)[0].published_date, "2026-11-21");
  throwsWith(() => markPublished(path, row().post_id, "2026-11-22"), "already marked published");
  throwsWith(() => markPublished(path, "nope", "2026-11-22"), 'No row with post_id "nope"');
  // Re-rendering a published post keeps it published.
  upsertLogRow(path, row({ amount: "26000000" }));
  assert.equal(readLog(path)[0].status, "published");
  assert.equal(readLog(path)[0].amount, "26000000");
  // Duplicates count rendered and published rows.
  throwsWith(() => checkDuplicate(readLog(path), candidate), "Duplicate");
  throwsWith(() => checkDuplicate([row({ status: "rendered" })], candidate), "Duplicate");
  // Older logs without the new columns read as "rendered".
  writeFileSync(path, "date,announced_date,company,stage,amount,currency,lead_investors,region,sectors,source_url,post_id\n2026-11-20,2026-11-20,X,seed,1,EUR,,europe,ai,https://x.io,p1\n");
  assert.equal(readLog(path)[0].status, "rendered");
});

test("caption lists the lead + at most 3 other investors, then 'and others'", () => {
  const many = build((d) => (d.round.otherInvestors = ["A Ventures", "B Capital", "C Partners", "D Fund", "E Labs"]));
  assert.match(many.caption.text, /led by Harbor Lane Capital, with participation from A Ventures, B Capital, C Partners and others\./);
  const facts = many.post.slides.find((s) => s.template === "LightFacts");
  assert.ok(facts?.template === "LightFacts" && facts.props.facts.some((f) => f.value === "A Ventures, B Capital, C Partners + 2 more"));
  const three = build((d) => (d.round.otherInvestors = ["A Ventures", "B Capital", "C Partners"]));
  assert.match(three.caption.text, /with participation from A Ventures, B Capital and C Partners\./);
});

// --- Hashtags -----------------------------------------------------------------------

test("hashtags: curated only, 5–8, chosen by stage, sector and region", () => {
  assert.deepEqual(build().caption.hashtags, [
    "#StartupFunding",
    "#SeriesA",
    "#Logistics",
    "#AI",
    "#EuropeanStartups",
    "#SupplyChain",
  ]);
  // Few specific tags → filled from the general list.
  assert.deepEqual(selectHashtags({ stage: "undisclosed-stage", sectors: ["fintech"], region: "other" }), [
    "#StartupFunding",
    "#FinTech",
    "#VentureCapital",
    "#Startups",
    "#TechNews",
  ]);
  const curated = new Set<string>([
    ...FUNDING_HASHTAGS.core,
    ...FUNDING_HASHTAGS.general,
    ...Object.values(STAGES).flatMap((s) => (s.hashtag ? [s.hashtag] : [])),
    ...Object.values(REGIONS).flatMap((r) => [...r.hashtags]),
    ...Object.values(SECTORS).flatMap((s) => [...s.hashtags]),
  ]);
  for (const stage of STAGE_IDS)
    for (const region of REGION_IDS)
      for (let i = 0; i < SECTOR_IDS.length; i += 3) {
        const tags = selectHashtags({ stage, region, sectors: SECTOR_IDS.slice(i, i + 3) });
        assert.ok(tags.length >= 5 && tags.length <= 8, `${tags.length} tags`);
        assert.equal(new Set(tags).size, tags.length, "no duplicates");
        for (const t of tags) assert.ok(curated.has(t), `${t} not curated`);
      }
  // Curated list: CamelCase and no case-insensitive duplicates.
  for (const t of curated) assert.match(t, /^#[A-Z0-9][A-Za-z0-9]*$/, `${t} is not CamelCase`);
  assert.equal(new Set([...curated].map((t) => t.toLowerCase())).size, curated.size);
  assert.ok(!curated.has("#ArtificialIntelligence"));
});

test("Outro Follow line: handle is only shown when set", async () => {
  const { channel, handleIsSet } = await import("../src/config/channel");
  assert.equal(channel.handle, null, "no handle decided yet: keep null, never invent one");
  assert.equal(handleIsSet(null), false);
  assert.equal(handleIsSet(""), false);
  assert.equal(handleIsSet("@[HANDLE]"), false);
  assert.equal(handleIsSet("@techventureradar"), true);
});
