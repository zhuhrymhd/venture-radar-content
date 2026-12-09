/**
 * EVENT RADAR input: data/events/<YYYY-MM-DD>-radar.json (date = post date).
 * Samples: data/events/sample-radar.json with "sample": true and a "postDate".
 */

import { z } from "zod";
import { AUDIENCE_IDS, EVENT_WINDOW_DAYS } from "../../config/events";
import { REGION_IDS } from "../../config/funding";
import { addDays } from "../../lib/dates";

const text = z.string().trim().min(1);
const isoDate = z.iso.date();
const httpUrl = z.url({ protocol: /^https?$/ });

export const MIN_EVENTS = 3;
export const MAX_EVENTS = 12;

export const eventSchema = z.strictObject({
  name: text.max(80),
  startDate: isoDate,
  endDate: isoDate,
  city: text,
  country: text,
  region: z.enum(REGION_IDS),
  audience: z.enum(AUDIENCE_IDS),
  organizer: text,
  /** The organizer's own site or registration page (verified there). Required. */
  officialUrl: httpUrl,
  sources: z
    .array(z.strictObject({ name: text, url: httpUrl, date: isoDate }))
    .min(1, "Each event needs at least one source (the organizer's page counts)."),
  /** Date the dates, city and link were checked on the organizer's site. */
  verifiedOn: isoDate,
});

export const radarDataSchema = z.strictObject({
  sample: z.boolean().optional(),
  /** Only in sample files (real files take the post date from the file name). */
  postDate: isoDate.optional(),
  /** Optional intro sentence for the caption (no figures; the count is computed). */
  intro: text.max(200).optional(),
  events: z.array(eventSchema),
});

export type RadarEvent = z.infer<typeof eventSchema>;
export type RadarData = z.infer<typeof radarDataSchema>;

export const parseRadarFileName = (fileName: string) => {
  const base = fileName.replace(/^.*[\\/]/, "");
  const m = base.match(/^(?:(\d{4}-\d{2}-\d{2})|(sample))-radar\.json$/);
  if (!m) throw new Error(`Event file name "${base}" must be <YYYY-MM-DD>-radar.json (or sample-radar.json).`);
  return { date: m[1] ?? null, sample: Boolean(m[2]) };
};

const nameKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Validates raw JSON + file name. Lists every problem. Returns data + post date. */
export const validateRadarData = (input: unknown, fileName: string): RadarData & { postDate: string; sample: boolean } => {
  const problems: string[] = [];
  let file: ReturnType<typeof parseRadarFileName> | null = null;
  try {
    file = parseRadarFileName(fileName);
  } catch (e) {
    problems.push(`✖ ${(e as Error).message}`);
  }
  const r = radarDataSchema.safeParse(input);
  if (!r.success) problems.push(z.prettifyError(r.error));
  let postDate = "";
  if (r.success && file) {
    const d = r.data;
    if (file.sample !== Boolean(d.sample)) {
      problems.push(file.sample ? '✖ sample-radar.json must set "sample": true.' : '✖ "sample": true is only allowed in sample-radar.json.');
    }
    if (file.sample && !d.postDate) problems.push('✖ Sample files need a "postDate".');
    if (!file.sample && d.postDate) problems.push('✖ "postDate" is only for samples; real files take it from the file name.');
    postDate = file.date ?? d.postDate ?? "";
    const windowEnd = addDays(postDate, EVENT_WINDOW_DAYS);

    if (d.events.length < MIN_EVENTS || d.events.length > MAX_EVENTS) {
      problems.push(`✖ EVENT RADAR needs ${MIN_EVENTS}–${MAX_EVENTS} events, got ${d.events.length}.`);
    }
    const seen = new Map<string, number>();
    d.events.forEach((e, i) => {
      const at = `events[${i}] "${e.name}"`;
      if (e.endDate < e.startDate) problems.push(`✖ ${at}: endDate ${e.endDate} is before startDate ${e.startDate}.`);
      if (e.startDate <= postDate) problems.push(`✖ ${at}: starts ${e.startDate}, not after the post date ${postDate}.`);
      if (e.startDate > windowEnd) {
        problems.push(`✖ ${at}: starts ${e.startDate}, outside the 6-week window (until ${windowEnd}).`);
      }
      if (e.verifiedOn > postDate) problems.push(`✖ ${at}: verifiedOn ${e.verifiedOn} is after the post date ${postDate}.`);
      const key = `${nameKey(e.name)}|${e.startDate}`;
      if (seen.has(key)) problems.push(`✖ ${at}: duplicate of events[${seen.get(key)}] (same name and start date).`);
      else seen.set(key, i);
    });
  }
  if (problems.length) throw new Error(`Invalid event radar data (${fileName.replace(/^.*[\\/]/, "")}):\n${problems.join("\n")}`);
  return { ...r.data!, postDate, sample: file!.sample };
};
