/**
 * Registers every composition shown in Remotion Studio and available to render.
 *
 * Phase 1: video carousels only (canvas.carousel, 1080x1350 @30fps).
 * Carousel: Slide / Post-Preview / ContactSheet take a post JSON (content/).
 */

import React from "react";
import { Composition, Folder, type CalculateMetadataFunction } from "remotion";
import "./brand/fonts";
import { canvas } from "./brand/tokens";
import { BACKGROUND_LOOP_SECONDS } from "./background/config";
import { BackgroundTextTest } from "./background/BackgroundTextTest";
import { NetworkBackground, networkBackgroundDefaults, type NetworkBackgroundProps } from "./background/NetworkBackground";
import { DarkShowcase } from "./components/showcase/DarkShowcase";
import { FitHeadlineOverflow, HeadlineFitTest } from "./components/showcase/HeadlineFitTest";
import { LightRankingShowcase, LightShowcase } from "./components/showcase/LightShowcase";
import { StatGridOverflow } from "./components/showcase/StatGridOverflow";
import {
  ContactSheet,
  contactSheetMetadata,
  PostPreview,
  postPreviewMetadata,
  SlideComposition,
  slideMetadata,
} from "./carousel/compositions";
import { secondsToFrames } from "./lib/timing";
import samplePost from "../content/sample-funding-alert-northwind-ai.json";

/** Background duration always equals one loop, so the rendered MP4 loops cleanly. */
const backgroundMetadata: CalculateMetadataFunction<NetworkBackgroundProps> = ({ props }) => ({
  durationInFrames: secondsToFrames(props.loopSeconds ?? BACKGROUND_LOOP_SECONDS, canvas.carousel.fps),
});

const LOOP_FRAMES = secondsToFrames(BACKGROUND_LOOP_SECONDS, canvas.carousel.fps);
/** Showcases: entrances (~1.5s) plus a hold. */
const SHOWCASE_FRAMES = secondsToFrames(3, canvas.carousel.fps);

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="Carousel">
        {/* Rendered by `npm run render:post`. Props: { post, index }. */}
        <Composition
          id="Slide"
          component={SlideComposition}
          calculateMetadata={slideMetadata}
          defaultProps={{ post: samplePost as unknown, index: 0 }}
          durationInFrames={180}
          fps={canvas.carousel.fps}
          width={canvas.carousel.width}
          height={canvas.carousel.height}
        />
        <Composition
          id="Post-Preview"
          component={PostPreview}
          calculateMetadata={postPreviewMetadata}
          defaultProps={{ post: samplePost as unknown }}
          durationInFrames={180}
          fps={canvas.carousel.fps}
          width={canvas.carousel.width}
          height={canvas.carousel.height}
        />
        <Composition
          id="ContactSheet"
          component={ContactSheet}
          calculateMetadata={contactSheetMetadata}
          defaultProps={{ post: samplePost as unknown }}
          durationInFrames={1}
          fps={canvas.carousel.fps}
          width={canvas.carousel.width}
          height={canvas.carousel.height}
        />
      </Folder>

      <Folder name="Background">
        <Composition
          id="Background-4x5"
          component={NetworkBackground}
          defaultProps={networkBackgroundDefaults}
          calculateMetadata={backgroundMetadata}
          durationInFrames={LOOP_FRAMES}
          fps={canvas.carousel.fps}
          width={canvas.carousel.width}
          height={canvas.carousel.height}
        />
        <Composition
          id="Background-9x16"
          component={NetworkBackground}
          defaultProps={networkBackgroundDefaults}
          calculateMetadata={backgroundMetadata}
          durationInFrames={LOOP_FRAMES}
          fps={canvas.reel.fps}
          width={canvas.reel.width}
          height={canvas.reel.height}
        />
        <Composition
          id="Background-TextTest-4x5"
          component={BackgroundTextTest}
          defaultProps={{}}
          durationInFrames={LOOP_FRAMES}
          fps={canvas.carousel.fps}
          width={canvas.carousel.width}
          height={canvas.carousel.height}
        />
      </Folder>

      <Folder name="Components">
        {(
          [
            ["Components-Dark-4x5", DarkShowcase],
            ["Components-Light-4x5", LightShowcase],
            ["Components-Light-Ranking-4x5", LightRankingShowcase],
          ] as const
        ).map(([id, component]) => (
          <Composition
            key={id}
            id={id}
            component={component}
            defaultProps={{ static: false }}
            durationInFrames={SHOWCASE_FRAMES}
            fps={canvas.carousel.fps}
            width={canvas.carousel.width}
            height={canvas.carousel.height}
          />
        ))}
      </Folder>

      <Folder name="Tests">
        <Composition
          id="Test-HeadlineFit"
          component={HeadlineFitTest}
          durationInFrames={1}
          fps={canvas.carousel.fps}
          width={canvas.carousel.width}
          height={canvas.carousel.height}
        />
        <Composition
          id="Test-HeadlineOverflow"
          component={FitHeadlineOverflow}
          durationInFrames={1}
          fps={canvas.carousel.fps}
          width={canvas.carousel.width}
          height={canvas.carousel.height}
        />
        <Composition
          id="Test-StatGridOverflow"
          component={StatGridOverflow}
          durationInFrames={1}
          fps={canvas.carousel.fps}
          width={canvas.carousel.width}
          height={canvas.carousel.height}
        />
      </Folder>
    </>
  );
};
