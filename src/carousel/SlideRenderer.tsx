import React from "react";
import { AbsoluteFill } from "remotion";
import { isSamplePost, SampleTag } from "../components/SampleTag";
import type { SlideContext } from "../templates/context";
import { templates } from "../templates/registry";
import type { Post } from "./schema";

/** Renders slide `index` of a validated post with its template (plus the SAMPLE tag on fictional sample posts). */
export const SlideRenderer: React.FC<{ post: Post; index: number; isStatic?: boolean }> = ({ post, index, isStatic }) => {
  const slide = post.slides[index];
  // Safe: zod validated that slide.props matches slide.template's schema.
  const Template = templates[slide.template].component as React.FC<{ props: typeof slide.props; ctx: SlideContext }>;
  const template = (
    <Template
      props={slide.props}
      ctx={{ postId: post.id, index, seed: `${post.id}:${index}`, sources: post.sources, isStatic }}
    />
  );
  if (!isSamplePost(post.id)) return template;
  return (
    <AbsoluteFill>
      {template}
      <SampleTag
        theme={slide.template.startsWith("Light") ? "light" : "dark"}
        belowLogo={slide.template === "DarkHero" || slide.template === "Outro"}
      />
    </AbsoluteFill>
  );
};
