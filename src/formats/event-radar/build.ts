/**
 * EVENT RADAR: upcoming tech, startup and VC events (next 6 weeks).
 *
 *   DarkHero        label "Event radar", "[[{{count}} events]] to watch in the next six weeks"
 *   LightEventList  ×N, up to 4 events per slide, sorted by date, pages balanced
 *   Outro
 *
 * Caption: intro + one line per event (name, dates, city), "Official links: link
 * in bio", curated hashtags. Max 150 words.
 */

import { AUDIENCES, EVENT_HASHTAGS } from "../../config/events";
import { REGIONS, type Region } from "../../config/funding";
import { validatePost, type Post, type Slide } from "../../carousel/schema";
import { assertCleanCopy } from "../../lib/copyGuard";
import { formatDate, formatDateRange } from "../../lib/dates";
import { pickHashtags } from "../../lib/hashtags";
import { wordCount } from "../funding-alert/schema";
import type { RadarData, RadarEvent } from "./schema";

export const RADAR_FORMAT_ID = "event-radar";
export const EVENTS_PER_SLIDE = 4;
export const RADAR_CAPTION_MAX_WORDS = 150;
const LABEL = "Event radar";

export class RadarCaptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RadarCaptionError";
  }
}

export const sortEvents = (events: RadarEvent[]) =>
  [...events].sort((a, b) => a.startDate.localeCompare(b.startDate) || a.name.localeCompare(b.name));

/** Splits into ceil(n/4) pages with sizes as even as possible (e.g. 5 → 3+2, 9 → 3+3+3). */
export const paginate = <T,>(items: T[], perPage = EVENTS_PER_SLIDE): T[][] => {
  const pages = Math.ceil(items.length / perPage);
  const out: T[][] = [];
  let i = 0;
  for (let p = 0; p < pages; p++) {
    const size = Math.ceil((items.length - i) / (pages - p));
    out.push(items.slice(i, i + size));
    i += size;
  }
  return out;
};

export type BuiltRadar = { postId: string; postDate: string; post: Post; caption: { text: string; words: number; hashtags: string[] } };

export const buildEventRadar = (d: RadarData & { postDate: string; sample: boolean }): BuiltRadar => {
  const events = sortEvents(d.events);
  const pages = paginate(events);
  const count = events.length;
  const headline = `[[${count} events]] to watch in the next six weeks`;
  const verified = [...events.map((e) => e.verifiedOn)].sort().at(-1)!;
  const highlight = formatDateRange(events[0].startDate, [...events.map((e) => e.endDate)].sort().at(-1)!);

  const slides: Slide[] = [
    { template: "DarkHero", props: { label: LABEL, headline, highlight } },
    ...pages.map(
      (page, p): Slide => ({
        template: "LightEventList",
        props: {
          label: pages.length > 1 ? `${LABEL} · ${p + 1}/${pages.length}` : LABEL,
          events: page.map((e) => ({
            name: e.name,
            startDate: e.startDate,
            endDate: e.endDate,
            city: e.city,
            country: e.country,
            audience: AUDIENCES[e.audience].label,
          })),
          source: `Organizer websites, checked ${formatDate(verified).replace(/ /g, " ")}`,
        },
      }),
    ),
    { template: "Outro", props: { tagline: "Startup and VC events for founders, tech and investors", sourcesSummary: "organizer websites (official links in bio)" } },
  ];

  // --- Caption ------------------------------------------------------------------
  const intro = d.intro ?? `${count} tech, startup and VC events in Europe, North America and the Middle East over the next six weeks.`;
  const lines = events.map((e) => `• ${e.name}: ${formatDateRange(e.startDate, e.endDate)}, ${e.city}`);
  const mainText = [intro, lines.join("\n")].join("\n\n");
  const words = wordCount(mainText);
  if (words > RADAR_CAPTION_MAX_WORDS) {
    throw new RadarCaptionError(`Caption main text has ${words} words; EVENT RADAR allows up to ${RADAR_CAPTION_MAX_WORDS}. Shorten the intro or drop events.`);
  }
  const regions = [...new Set(events.map((e) => e.region))];
  const audiences = [...new Set(events.map((e) => e.audience))];
  const hashtags = pickHashtags({
    ordered: [
      ...EVENT_HASHTAGS.core,
      ...audiences.map((a) => EVENT_HASHTAGS.audience[a]),
      ...regions.map((r) => REGIONS[r as Region].hashtags[0]),
    ],
    general: EVENT_HASHTAGS.general,
    min: EVENT_HASHTAGS.min,
    max: EVENT_HASHTAGS.max,
  });
  const captionText =
    [headline.replace(/\[\[|\]\]/g, ""), mainText, "Official links: link in bio.", hashtags.join(" ")].join("\n\n") + "\n";

  // Event names are proper nouns (e.g. "Disrupt"); the guard checks our own copy only.
  assertCleanCopy({ headline, intro: d.intro }, "Copy guard");

  const postId = d.sample ? `sample-${RADAR_FORMAT_ID}` : `${d.postDate}-${RADAR_FORMAT_ID}`;
  const sources = [...new Map(events.flatMap((e) => e.sources).map((s) => [s.url, s])).values()];
  const post = validatePost({ id: postId, date: d.postDate, format: RADAR_FORMAT_ID, caption: captionText, sources, slides });
  return { postId, postDate: d.postDate, post, caption: { text: captionText, words, hashtags } };
};
