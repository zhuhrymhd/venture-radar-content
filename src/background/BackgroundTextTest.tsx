/**
 * Preview only: background loop + sample headline/body, to judge readability.
 * Not a template. Real slide layouts come in src/templates/ (step 4).
 */

import React from "react";
import { AbsoluteFill } from "remotion";
import { colors, safeZones, spacing, typeScale } from "../brand/tokens";
import { BackgroundLoop, type BackgroundLoopProps } from "./BackgroundLoop";

export type BackgroundTextTestProps = {
  background?: BackgroundLoopProps;
};

export const BackgroundTextTest: React.FC<BackgroundTextTestProps> = ({ background }) => {
  const safe = safeZones.carousel;
  return (
    <AbsoluteFill>
      <BackgroundLoop seed="text-test" {...background} />
      <AbsoluteFill
        style={{
          padding: `${safe.top}px ${safe.right}px ${safe.bottom}px ${safe.left}px`,
          justifyContent: "flex-start",
          paddingTop: 300,
        }}
      >
        <div
          style={{
            fontFamily: typeScale.label.family,
            fontWeight: typeScale.label.weight,
            fontSize: typeScale.label.size,
            letterSpacing: typeScale.label.letterSpacing,
            textTransform: typeScale.label.textTransform,
            color: colors.turquoise,
            marginBottom: spacing.md,
          }}
        >
          Sample label
        </div>
        <h1
          style={{
            margin: 0,
            maxWidth: 860,
            fontFamily: typeScale.headline.family,
            fontWeight: typeScale.headline.weight,
            fontSize: 100,
            lineHeight: typeScale.headline.lineHeight,
            letterSpacing: typeScale.headline.letterSpacing,
            color: colors.white,
          }}
        >
          What if capital moves <span style={{ color: colors.turquoise }}>faster than the market?</span>
        </h1>
        <p
          style={{
            marginTop: spacing.lg,
            marginBottom: 0,
            maxWidth: 760,
            fontFamily: typeScale.body.family,
            fontWeight: typeScale.body.weight,
            fontSize: 40,
            lineHeight: typeScale.body.lineHeight,
            color: colors.white,
            opacity: 0.88,
          }}
        >
          A short body line in Inter, set at 40px, to check contrast on the moving background.
        </p>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
