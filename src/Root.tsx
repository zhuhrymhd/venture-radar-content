/**
 * Registers every composition shown in Remotion Studio and available to render.
 *
 * Phase 1: video carousels only (canvas.carousel, 1080x1350 @30fps).
 * Format compositions (FUNDING ALERT, WEEK IN VC, ...) will be registered here
 * from step 5 onwards. Reels will get their own folder of compositions later.
 */

import React from "react";
import { AbsoluteFill, Composition, Folder } from "remotion";
import "./brand/fonts";
import { canvas, colors, safeZones, typeScale } from "./brand/tokens";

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

export const RemotionRoot: React.FC = () => {
  return (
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
  );
};
