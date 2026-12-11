/**
 * Build helpers shared by the single-story formats (funding alert, deal watch,
 * vc movement, startup spotlight): post ids, copy guards, chips, name lists, the Analysis slide and
 * the final post. Pure (no file access).
 */

import { REGIONS, type Region } from "../config/funding";
import { SECTORS, type Sector } from "../config/sectors";
import { validatePost, type Post, type Slide } from "../carousel/schema";
import type { Caption } from "./caption";
import { assertCleanCopy } from "./copyGuard";
import type { DataFileName, TypedSource } from "./dataFile";
import { assertNoTypedFigures, fillPlaceholders } from "./placeholders";

export type BuiltStory = { postId: string; postDate: string; post: Post; caption: Caption };

type StoryCopy = { headline: string; statement?: string; highlight?: string };

/** <date>-<format>-<slug>, or sample-<format>-<slug> for samples. */
export const storyPostId = (formatId: string, file: DataFileName) =>
  file.sample ? `sample-${formatId}-${file.slug}` : `${file.date}-${formatId}-${file.slug}`;

/** Rejects typed figures in the copy, then fills {{placeholders}} in headline and statement. */
export const fillStoryCopy = (copy: StoryCopy, values: Record<string, string>, hint: string) => {
  assertNoTypedFigures(copy.headline, "copy.headline", hint);
  if (copy.statement) assertNoTypedFigures(copy.statement, "copy.statement", hint);
  if (copy.highlight) assertNoTypedFigures(copy.highlight, "copy.highlight", hint);
  return {
    headline: fillPlaceholders(copy.headline, values, "copy.headline"),
    statement: copy.statement ? fillPlaceholders(copy.statement, values, "copy.statement") : undefined,
  };
};

/** Copy guard over everything we write ourselves. */
export const assertStoryCopyClean = (o: {
  headline: string;
  statement?: string;
  highlight?: string;
  analysis?: { headline: string; body: string };
  caption: string;
}) =>
  assertCleanCopy(
    {
      "copy.headline": o.headline,
      "copy.statement": o.statement,
      "copy.highlight": o.highlight,
      "context.analysis.headline": o.analysis?.headline,
      "context.analysis.body": o.analysis?.body,
      caption: o.caption,
    },
    "Copy guard",
  );

/** Chips: sectors, then every region with a label; max 3, at least one sector. */
export const storyChips = (sectors: readonly Sector[], regions: readonly Region[]) => {
  const regionLabels = regions.map((r) => REGIONS[r].label).filter((l): l is NonNullable<typeof l> => Boolean(l));
  return [...sectors.slice(0, Math.max(1, 3 - regionLabels.length)).map((s) => SECTORS[s].label), ...regionLabels].slice(0, 3);
};

/** "A, B, C + 2 more" so long name lists fit a fact row. */
export const nameList = (names: readonly string[], max = 3) =>
  names.length > max ? `${names.slice(0, max).join(", ")} + ${names.length - max} more` : names.join(", ");

/** "Analysis" slide (opinion), sourced to our analysis and the first source. */
export const analysisSlide = (analysis: { headline: string; body: string }, sources: readonly Pick<TypedSource, "name">[]): Slide => ({
  template: "LightText",
  props: {
    label: "Analysis",
    kind: "analysis",
    headline: analysis.headline,
    body: analysis.body,
    source: `Tech & Venture Radar analysis; ${sources[0].name}`,
  },
});

/** Validated post JSON (source types stay in the data file). */
export const storyPost = (o: {
  postId: string;
  postDate: string;
  formatId: string;
  caption: Caption;
  /** Any typed source (official / media, or the spotlight's company / official / media). */
  sources: readonly Pick<TypedSource, "name" | "url" | "date">[];
  slides: Slide[];
}): BuiltStory => ({
  postId: o.postId,
  postDate: o.postDate,
  caption: o.caption,
  post: validatePost({
    id: o.postId,
    date: o.postDate,
    format: o.formatId,
    caption: o.caption.text,
    sources: o.sources.map(({ name, url, date }) => ({ name, url, date })),
    slides: o.slides,
  }),
});
