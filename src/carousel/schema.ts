/**
 * Carousel post model: one JSON file in content/ = one Instagram post.
 *
 * Rules (validated before anything renders):
 * - 2–10 slides; first is DarkHero, last is Outro (and only there)
 * - every Light* data slide has a source line (`source` is required)
 * - sources: at least one, each with name, URL and date
 * - LightRanking totals are computed ({{total}}), mixed currencies need fx
 */

import { z } from "zod";
import { resolveRanking } from "../templates/ranking";
import {
  darkHeroSchema,
  darkStatementSchema,
  lightEventListSchema,
  lightFactsSchema,
  lightFundListSchema,
  lightRankingSchema,
  lightStatGridSchema,
  lightTextSchema,
  outroSchema,
} from "../templates/schemas";

const durationSeconds = z.number().min(3).max(15).optional();

export const slideSchema = z.discriminatedUnion("template", [
  z.strictObject({ template: z.literal("DarkHero"), props: darkHeroSchema, durationSeconds }),
  z.strictObject({ template: z.literal("DarkStatement"), props: darkStatementSchema, durationSeconds }),
  z.strictObject({ template: z.literal("LightFacts"), props: lightFactsSchema, durationSeconds }),
  z.strictObject({ template: z.literal("LightRanking"), props: lightRankingSchema, durationSeconds }),
  z.strictObject({ template: z.literal("LightText"), props: lightTextSchema, durationSeconds }),
  z.strictObject({ template: z.literal("LightEventList"), props: lightEventListSchema, durationSeconds }),
  z.strictObject({ template: z.literal("LightFundList"), props: lightFundListSchema, durationSeconds }),
  z.strictObject({ template: z.literal("LightStatGrid"), props: lightStatGridSchema, durationSeconds }),
  z.strictObject({ template: z.literal("Outro"), props: outroSchema, durationSeconds }),
]);

export const sourceSchema = z.strictObject({
  name: z.string().trim().min(1),
  url: z.url({ protocol: /^https?$/ }),
  date: z.iso.date(),
});

export const postSchema = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use a lowercase slug, e.g. 2026-12-10-funding-alert-northwind"),
    date: z.iso.date(),
    format: z.string().regex(/^[a-z0-9-]+$/, "Use a lowercase format slug, e.g. funding-alert"),
    caption: z.string(),
    sources: z.array(sourceSchema).min(1, "A post needs at least one source"),
    slides: z.array(slideSchema).min(2, "A carousel needs at least 2 slides").max(10, "A carousel has at most 10 slides"),
  })
  .superRefine((post, ctx) => {
    for (const issue of orderIssues(post)) ctx.addIssue({ code: "custom", ...issue });
    post.slides.forEach((s, i) => {
      if (s.template === "LightRanking") {
        try {
          resolveRanking(s.props);
        } catch (e) {
          ctx.addIssue({ code: "custom", path: ["slides", i, "props"], message: (e as Error).message });
        }
      }
    });
  });

type Issue = { path: (string | number)[]; message: string };

/** Slide-order rules. Works on raw input too, so they are reported even when other fields fail. */
const orderIssues = (input: unknown): Issue[] => {
  const slides = (input as { slides?: unknown })?.slides;
  if (!Array.isArray(slides) || slides.length === 0) return [];
  const t = (i: number) => (slides[i] as { template?: unknown })?.template;
  const last = slides.length - 1;
  const issues: Issue[] = [];
  slides.forEach((_, i) => {
    const path = ["slides", i, "template"];
    if (i === 0 && t(i) !== "DarkHero") issues.push({ path, message: "The first slide must be DarkHero." });
    if (i !== 0 && t(i) === "DarkHero") issues.push({ path, message: "DarkHero is only allowed as slide 1." });
    if (i === last && t(i) !== "Outro") issues.push({ path, message: "The last slide must be Outro." });
    if (i !== last && t(i) === "Outro") issues.push({ path, message: "Outro is only allowed as the last slide." });
  });
  return issues;
};

export type Post = z.infer<typeof postSchema>;
export type Slide = z.infer<typeof slideSchema>;

/** Validates raw JSON. Throws one readable error listing every problem. */
export const validatePost = (input: unknown): Post => {
  const result = postSchema.safeParse(input);
  if (result.success) return result.data;
  // zod skips whole-post refinements when a field fails; add the order rules so
  // one run lists every problem.
  const error = result.error;
  const seen = new Set(error.issues.map((i) => `${i.path.join(".")}|${i.message}`));
  for (const issue of orderIssues(input)) {
    if (!seen.has(`${issue.path.join(".")}|${issue.message}`)) error.issues.push({ code: "custom", input, ...issue });
  }
  const id = typeof input === "object" && input && "id" in input ? ` "${String((input as { id: unknown }).id)}"` : "";
  throw new Error(`Invalid carousel${id}:\n${z.prettifyError(error)}`);
};
