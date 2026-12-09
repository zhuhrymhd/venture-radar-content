/**
 * Registers every composition shown in Remotion Studio and available to render.
 *
 * Phase 1: video carousels only (canvas.carousel, 1080x1350 @30fps).
 * Format compositions (FUNDING ALERT, WEEK IN VC, ...) will be registered here
 * from step 5 onwards.
 */

import React from "react";
import { AbsoluteFill, Composition, Folder, type CalculateMetadataFunction } from "remotion";
import "./brand/fonts";
import { canvas, colors, safeZones, typeScale } from "./brand/tokens";
import { BACKGROUND_LOOP_SECONDS } from "./background/config";
import { BackgroundTextTest } from "./background/BackgroundTextTest";
import { NetworkBackground, networkBackgroundDefaults, type NetworkBackgroundProps } from "./background/NetworkBackground";
import { DarkShowcase } from "./components/showcase/DarkShowcase";
import { FitHeadlineOverflow, HeadlineFitTest } from "./components/showcase/HeadlineFitTest";
import { LightRankingShowcase, LightShowcase } from "./components/showcase/LightShowcase";
import { secondsToFrames } from "./lib/timing";

// Temporary placeholder so we can confirm Studio, fonts and tokens work.
// Remove once the first real format is registered.
const Placeholder: React.FC = () => {
  const safe = safeZones.carousel;
  return (
    <AbsoluteFill
      style={{
        backgroundColor: colors.white,
        justifyContent: "center",
        alignItems: "center",
        padding: `${safe.top}px ${safe.right}px ${safe.bottom}px ${safe.left}px`,
      }}
    >
      <h1
        style={{
          margin: 0,
          fontFamily: typeScale.headline.family,
          fontWeight: typeScale.headline.weight,
          fontSize: typeScale.headline.max,
          lineHeight: typeScale.headline.lineHeight,
          letterSpacing: typeScale.headline.letterSpacing,
          color: colors.navy,
          textAlign: "center",
        }}
      >
        Tech &amp; Venture Radar
      </h1>
    </AbsoluteFill>
  );
};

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
        <Composition
          id="Placeholder"
          component={Placeholder}
          durationInFrames={canvas.carousel.fps * 3}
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
      </Folder>
    </>
  );
};
