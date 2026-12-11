/**
 * TECH PULSE builder: validated data → carousel post JSON + caption (6 slides).
 *
 *   DarkHero       label "Tech pulse", headline, highlight = copy.highlight or the
 *                  development type ("Proposed regulation", "Cost shift")
 *   DarkStatement  headline = copy.statement (what changed), body = development.text
 *   LightStatGrid  "Key numbers": 2–4 stat tiles (number from keyStats, label,
 *                  "as of · source" tag), optional copy.statsHeadline
 *   LightText      "Who is affected" (facts)
 *   LightText      "Analysis": for investors, for founders (opinion)
 *   Outro          tagline PULSE_OUTRO_TAGLINE
 *
 * Pure (no file access): scripts/pulse.mts handles files, the log and rendering.
 */

import { DEVELOPMENT_TYPES, PRIMARY_SOURCE_TYPES, PULSE_MAX_SLIDES, PULSE_OUTRO_TAGLINE, STATUSES } from "../../config/techPulse";
import type { Slide } from "../../carousel/schema";
import { assertCleanCopy } from "../../lib/copyGuard";
import { sourceLine } from "../../lib/sourceLine";
import { storyPost, storyPostId, type BuiltStory } from "../../lib/story";
import { DataRuleError } from "../../lib/totals";
import { asOfText, buildPulseCaption, fill, implicationsText } from "./caption";
import { pulsePostDate, type PulseSource, type TechPulseData, type TechPulseInput } from "./schema";

export const FORMAT_ID = "tech-pulse";
const LABEL = "Tech pulse";
/** StatGrid tag limit (see statTileSchema). */
const TAG_MAX = 48;

export type BuiltPulse = BuiltStory;

export const postIdFor = (d: TechPulseInput) => storyPostId(FORMAT_ID, d.file);

/** Default slide-1 highlight: "Proposed regulation", "Adopted standard", "Policy in force", "Cost shift". */
export const heroHighlightFor = (d: Pick<TechPulseData, "development">) => {
  const type = DEVELOPMENT_TYPES[d.development.type].label;
  const s = d.development.status;
  if (!s) return type;
  return s === "in-force" ? `${type} in force` : `${STATUSES[s].label} ${type.toLowerCase()}`;
};

/** "2025 · Eurostat": the tile's as-of / source tag. */
export const statTag = (d: TechPulseData, i: number) => {
  const s = d.keyStats[i];
  const tag = `${asOfText(s.asOf)} · ${d.sources[s.source].name}`;
  if (tag.length > TAG_MAX) {
    throw new DataRuleError(`keyStats[${i}] tag "${tag}" is longer than ${TAG_MAX} characters: shorten the name of source ${s.source}.`);
  }
  return tag;
};

const sourcesAt = (d: TechPulseData, idx: number[]): PulseSource[] => [...new Set(idx)].map((i) => d.sources[i]);

export const buildTechPulse = (d: TechPulseInput): BuiltPulse => {
  const headline = fill(d, d.copy.headline, "copy.headline");
  const statement = fill(d, d.copy.statement, "copy.statement");
  const statsHeadline = d.copy.statsHeadline ? fill(d, d.copy.statsHeadline, "copy.statsHeadline") : undefined;
  const devText = fill(d, d.development.text, "development.text");
  const who = { headline: fill(d, d.whoIsAffected.headline, "whoIsAffected.headline"), body: fill(d, d.whoIsAffected.body, "whoIsAffected.body") };
  const implications = { headline: fill(d, d.implications.headline, "implications.headline"), body: implicationsText(d) };

  const caption = buildPulseCaption(d, headline);
  assertCleanCopy(
    {
      "copy.headline": headline,
      "copy.statement": statement,
      "copy.highlight": d.copy.highlight,
      "copy.statsHeadline": statsHeadline,
      "development.text": devText,
      "whoIsAffected.headline": who.headline,
      "whoIsAffected.body": who.body,
      "implications.headline": implications.headline,
      "implications.body": implications.body,
      caption: caption.text,
    },
    "Copy guard",
  );

  const primary = d.sources.find((s) => PRIMARY_SOURCE_TYPES.includes(s.type)) ?? d.sources[0];
  const slides: Slide[] = [
    { template: "DarkHero", props: { label: LABEL, headline, highlight: d.copy.highlight ?? heroHighlightFor(d) } },
    { template: "DarkStatement", props: { headline: statement, body: devText } },
    {
      template: "LightStatGrid",
      props: {
        label: "Key numbers",
        ...(statsHeadline ? { headline: statsHeadline } : {}),
        stats: d.keyStats.map((s, i) => ({
          value: s.value,
          kind: s.kind,
          ...(s.currency ? { currency: s.currency } : {}),
          ...(s.unit ? { unit: s.unit } : {}),
          label: s.label,
          tag: statTag(d, i),
        })),
        source: sourceLine(sourcesAt(d, d.keyStats.map((s) => s.source))),
      },
    },
    {
      template: "LightText",
      props: { label: "Who is affected", kind: "context", headline: who.headline, body: who.body, source: sourceLine(sourcesAt(d, [d.whoIsAffected.source])) },
    },
    {
      template: "LightText",
      props: { label: "Analysis", kind: "analysis", headline: implications.headline, body: implications.body, source: `Tech & Venture Radar analysis; ${primary.name}` },
    },
    { template: "Outro", props: { tagline: PULSE_OUTRO_TAGLINE } },
  ];
  if (slides.length > PULSE_MAX_SLIDES) throw new Error(`Tech pulse posts have at most ${PULSE_MAX_SLIDES} slides.`);

  return storyPost({ postId: postIdFor(d), postDate: pulsePostDate(d), formatId: FORMAT_ID, caption, sources: d.sources, slides });
};
