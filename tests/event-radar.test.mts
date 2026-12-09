/**
 * EVENT RADAR tests: 6-week window, officialUrl required, count limits,
 * duplicates, sorting and pagination across slides, caption rules.
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { dateBlockText } from "../src/lib/dates";
import { buildEventRadar, paginate, RADAR_CAPTION_MAX_WORDS } from "../src/formats/event-radar/build";
import { validateRadarData, type RadarEvent } from "../src/formats/event-radar/schema";

const FILE = "data/events/sample-radar.json";
const sample = () => JSON.parse(readFileSync(FILE, "utf8"));
const validate = (mutate: (d: ReturnType<typeof sample>) => void = () => {}, file = FILE) => {
  const d = sample();
  mutate(d);
  return validateRadarData(d, file);
};
const event = (i: number, startDate: string): RadarEvent => ({
  ...sample().events[0],
  name: `Test Event ${String(i).padStart(2, "0")}`,
  startDate,
  endDate: startDate,
});

test("sample validates and builds", () => {
  const built = buildEventRadar(validate());
  assert.equal(built.postId, "sample-event-radar");
  assert.deepEqual(
    built.post.slides.map((s) => s.template),
    ["DarkHero", "LightEventList", "LightEventList", "Outro"],
  );
});

test("event outside the 6-week window fails; so does one on or before the post date", () => {
  assert.throws(() => validate((d) => (d.events[0].startDate = d.events[0].endDate = "2027-01-21")), /outside the 6-week window \(until 2027-01-20\)/);
  assert.doesNotThrow(() => validate((d) => (d.events[0].startDate = d.events[0].endDate = "2027-01-20")));
  assert.throws(() => validate((d) => (d.events[0].startDate = d.events[0].endDate = "2026-12-09")), /not after the post date/);
});

test("missing officialUrl fails", () => {
  assert.throws(() => validate((d) => delete d.events[2].officialUrl), /officialUrl/);
  assert.throws(() => validate((d) => (d.events[2].officialUrl = "not a url")), /officialUrl/);
});

test("3–12 events, no duplicates, end not before start, file name rules", () => {
  assert.throws(() => validate((d) => (d.events = d.events.slice(0, 2))), /needs 3–12 events, got 2/);
  assert.throws(() => validate((d) => d.events.push({ ...d.events[0], name: "nordic founders SUMMIT" })), /duplicate of events\[0\]/);
  assert.throws(() => validate((d) => (d.events[0].endDate = "2027-01-01")), /before startDate/);
  assert.throws(() => validate((d) => delete d.sample, FILE), /sample-radar\.json must set "sample": true/);
  assert.throws(() => validate(() => {}, "data/events/radar.json"), /must be <YYYY-MM-DD>-radar\.json/);
});

test("pagination: up to 4 per slide, balanced, sorted by date, ≤ 10 slides", () => {
  assert.deepEqual(paginate([1, 2, 3]).map((p) => p.length), [3]);
  assert.deepEqual(paginate([1, 2, 3, 4, 5]).map((p) => p.length), [3, 2]);
  assert.deepEqual(paginate([1, 2, 3, 4, 5, 6, 7, 8, 9]).map((p) => p.length), [3, 3, 3]);
  assert.deepEqual(paginate(Array.from({ length: 12 }, (_, i) => i)).map((p) => p.length), [4, 4, 4]);

  const dates = ["2027-01-15", "2026-12-20", "2027-01-02", "2026-12-12", "2027-01-10", "2026-12-28", "2027-01-05", "2026-12-15", "2027-01-18", "2026-12-22", "2027-01-08", "2026-12-31"];
  const built = buildEventRadar(validate((d) => (d.events = dates.map((s, i) => event(i, s)))));
  const lists = built.post.slides.filter((s) => s.template === "LightEventList");
  assert.equal(lists.length, 3);
  assert.ok(built.post.slides.length <= 10);
  const shown = lists.flatMap((s) => (s.props as { events: { startDate: string }[] }).events.map((e) => e.startDate));
  assert.deepEqual(shown, [...dates].sort());
  assert.deepEqual(lists.map((s) => (s.props as { label: string }).label), ["Event radar · 1/3", "Event radar · 2/3", "Event radar · 3/3"]);
  assert.match((built.post.slides[0].props as { headline: string }).headline, /^\[\[12 events\]\]/);
});

test("caption: one line per event, link in bio, curated hashtags, ≤ 150 words", () => {
  const built = buildEventRadar(validate());
  const lines = built.caption.text.split("\n").filter((l) => l.startsWith("• "));
  assert.equal(lines.length, 7);
  assert.equal(lines[0], "• Applied AI Leaders Day: 16 Dec 2026, Toronto");
  assert.match(built.caption.text, /Official links: link in bio\./);
  assert.ok(built.caption.words <= RADAR_CAPTION_MAX_WORDS);
  assert.ok(built.caption.hashtags.length >= 5 && built.caption.hashtags.length <= 8);
  assert.ok(built.caption.hashtags.every((h) => /^#[A-Z][A-Za-z]+$/.test(h)));
  assert.throws(
    () => buildEventRadar(validate((d) => (d.intro = Array(30).fill("events").join(" ") + "."))),
    /String must contain at most 200|Too big|at most 200/i,
  );
});

test("date block text: same month stacked, across months as a full range", () => {
  assert.deepEqual(dateBlockText("2027-01-13", "2027-01-14"), { text: "13–14 JAN", parts: [{ day: "13–14", month: "JAN" }] });
  assert.deepEqual(dateBlockText("2027-01-14", "2027-01-14"), { text: "14 JAN", parts: [{ day: "14", month: "JAN" }] });
  const cross = dateBlockText("2026-12-29", "2027-01-02");
  assert.equal(cross.text, "29 DEC – 2 JAN");
  assert.deepEqual(cross.parts, [{ day: "29", month: "DEC" }, { day: "2", month: "JAN" }]);
  assert.equal(dateBlockText("2027-02-27", "2027-03-01").text, "27 FEB – 1 MAR");
  assert.ok(!/\d+–\d+ \w{3}–\w{3}/.test(cross.text), 'no "29–2 / DEC–JAN" style');
});

test("event slide props keep dates; the cross-month event renders as one range", () => {
  const built = buildEventRadar(validate());
  const riyadh = built.post.slides
    .flatMap((s) => (s.template === "LightEventList" ? (s.props as { events: { name: string; startDate: string; endDate: string }[] }).events : []))
    .find((e) => e.name === "Riyadh Startup Expo")!;
  assert.equal(dateBlockText(riyadh.startDate, riyadh.endDate).text, "29 DEC – 2 JAN");
  assert.match(built.caption.text, /• Riyadh Startup Expo: 29 Dec 2026 – 2 Jan 2027, Riyadh/);
});
