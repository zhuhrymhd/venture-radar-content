/**
 * Carousel compositions. All take the raw post JSON as `post` and validate it
 * in calculateMetadata, so invalid input fails before any frame renders.
 *
 * - Slide:        one slide as its own video (props: post, index)
 * - PostPreview:  every slide in sequence, for Studio
 * - ContactSheet: final frame of every slide in a grid, for quick review
 *                 (render its last frame)
 */

import React from "react";
import { AbsoluteFill, Freeze, Series, type CalculateMetadataFunction } from "remotion";
import { colors, fontFamilies, fontWeights, spacing } from "../brand/tokens";
import { canvas } from "../brand/tokens";
import { CanvasProvider } from "../lib/canvas";
import { validatePost, type Post } from "./schema";
import { SlideRenderer } from "./SlideRenderer";
import { slideFrames } from "./timing";

// Remotion props must be plain JSON; `post` is validated into a Post.
export type SlideCompositionProps = { post: unknown; index: number };
export type PostCompositionProps = { post: unknown };

// --- Slide -----------------------------------------------------------------------

export const slideMetadata: CalculateMetadataFunction<SlideCompositionProps> = ({ props }) => {
  const post = validatePost(props.post);
  if (!Number.isInteger(props.index) || props.index < 0 || props.index >= post.slides.length) {
    throw new Error(`Slide index ${props.index} is out of range: "${post.id}" has ${post.slides.length} slides.`);
  }
  return { durationInFrames: slideFrames(post.slides[props.index], canvas.carousel.fps), props: { ...props, post } };
};

export const SlideComposition: React.FC<SlideCompositionProps> = ({ post, index }) => (
  <SlideRenderer post={post as Post} index={index} />
);

// --- Post preview ---------------------------------------------------------------------

export const postPreviewMetadata: CalculateMetadataFunction<PostCompositionProps> = ({ props }) => {
  const post = validatePost(props.post);
  const total = post.slides.reduce((sum, s) => sum + slideFrames(s, canvas.carousel.fps), 0);
  return { durationInFrames: total, props: { post } };
};

export const PostPreview: React.FC<PostCompositionProps> = ({ post: raw }) => {
  const post = raw as Post;
  return (
    <Series>
      {post.slides.map((s, i) => (
        <Series.Sequence key={i} durationInFrames={slideFrames(s, canvas.carousel.fps)}>
          <SlideRenderer post={post} index={i} />
        </Series.Sequence>
      ))}
    </Series>
  );
};

// --- Contact sheet ------------------------------------------------------------------------

const THUMB_SCALE = 0.4;
const THUMB_W = canvas.carousel.width * THUMB_SCALE;
const THUMB_H = canvas.carousel.height * THUMB_SCALE;
const GAP = spacing.md;
const PAD = spacing.lg;
const CAPTION_H = 44;
const HEADER_H = 72;
const MAX_COLUMNS = 5;

const sheetLayout = (count: number) => {
  const cols = Math.min(count, MAX_COLUMNS);
  const rows = Math.ceil(count / cols);
  return {
    cols,
    width: Math.round(PAD * 2 + cols * THUMB_W + (cols - 1) * GAP),
    height: Math.round(PAD * 2 + HEADER_H + rows * (THUMB_H + CAPTION_H) + (rows - 1) * GAP),
  };
};

export const contactSheetMetadata: CalculateMetadataFunction<PostCompositionProps> = ({ props }) => {
  const post = validatePost(props.post);
  const { width, height } = sheetLayout(post.slides.length);
  // As long as the longest slide: Remotion clamps frames to the composition
  // length, so each <Freeze> at a slide's last frame needs that much room.
  // Render the still at the LAST frame (durationInFrames - 1).
  const longest = Math.max(...post.slides.map((s) => slideFrames(s, canvas.carousel.fps)));
  return { durationInFrames: longest, width, height, props: { post } };
};

export const ContactSheet: React.FC<PostCompositionProps> = ({ post: raw }) => {
  const post = raw as Post;
  const { cols } = sheetLayout(post.slides.length);
  const fps = canvas.carousel.fps;
  return (
    <AbsoluteFill style={{ backgroundColor: "#F3F5F8", padding: PAD, fontFamily: fontFamilies.body }}>
      <div style={{ height: HEADER_H, color: colors.ink, fontSize: 30, fontWeight: fontWeights.semibold }}>
        {post.id} <span style={{ color: colors.muted, fontWeight: fontWeights.regular }}>· {post.date} · {post.slides.length} slides</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, ${THUMB_W}px)`, gap: GAP }}>
        {post.slides.map((s, i) => (
          <div key={i}>
            <div style={{ height: CAPTION_H, fontSize: 22, color: colors.muted }}>
              <span style={{ color: colors.ink, fontWeight: fontWeights.semibold }}>{String(i + 1).padStart(2, "0")}</span>{" "}
              {s.template} · {(slideFrames(s, fps) / fps).toFixed(0)}s
            </div>
            <div
              style={{
                position: "relative",
                width: THUMB_W,
                height: THUMB_H,
                overflow: "hidden",
                boxShadow: "0 0 0 1px rgba(15, 23, 42, 0.12)",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  width: canvas.carousel.width,
                  height: canvas.carousel.height,
                  transform: `scale(${THUMB_SCALE})`,
                  transformOrigin: "top left",
                }}
              >
                <CanvasProvider width={canvas.carousel.width} height={canvas.carousel.height}>
                  <Freeze frame={slideFrames(s, fps) - 1}>
                    <SlideRenderer post={post} index={i} />
                  </Freeze>
                </CanvasProvider>
              </div>
            </div>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
