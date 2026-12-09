import React from "react";
import type { SlideContext } from "../templates/context";
import { templates } from "../templates/registry";
import type { Post } from "./schema";

/** Renders slide `index` of a validated post with its template. */
export const SlideRenderer: React.FC<{ post: Post; index: number; isStatic?: boolean }> = ({ post, index, isStatic }) => {
  const slide = post.slides[index];
  // Safe: zod validated that slide.props matches slide.template's schema.
  const Template = templates[slide.template].component as React.FC<{ props: typeof slide.props; ctx: SlideContext }>;
  return (
    <Template
      props={slide.props}
      ctx={{ postId: post.id, index, seed: `${post.id}:${index}`, sources: post.sources, isStatic }}
    />
  );
};
