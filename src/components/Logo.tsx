/**
 * Logo: channel wordmark, top-left on the first and last slide only.
 *
 * Text placeholder until the real logo arrives. To switch to the image:
 * put the files in public/logo/ and set LOGO_FILES below (one per theme).
 */

import React from "react";
import { Img, staticFile, useCurrentFrame } from "remotion";
import { fontFamilies, fontWeights } from "../brand/tokens";
import { entranceStyle } from "../lib/motion";
import { sizes } from "./sizes";
import { themes, type BaseProps } from "./theme";

/** Set to e.g. "logo/logo-light.svg" (white logo for dark slides) when available. */
export const LOGO_FILES: Record<"dark" | "light", string | null> = {
  dark: null,
  light: null,
};

export type LogoProps = BaseProps & {
  /** Image height in px when a logo file is used. */
  height?: number;
};

export const Logo: React.FC<LogoProps> = ({ theme = "dark", height = 56, delay = 0, static: isStatic }) => {
  const frame = useCurrentFrame();
  const roles = themes[theme];
  const file = LOGO_FILES[theme];
  const style = entranceStyle(frame, delay, isStatic);

  if (file) {
    return <Img src={staticFile(file)} style={{ height, width: "auto", display: "block", ...style }} />;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, ...style }}>
      <div
        style={{
          fontFamily: fontFamilies.body,
          fontWeight: fontWeights.bold,
          fontSize: sizes.logoWordmark,
          letterSpacing: "0.14em",
          lineHeight: 1,
          color: roles.text,
          whiteSpace: "nowrap",
        }}
      >
        TECH <span style={{ color: roles.accent }}>&amp;</span> VENTURE RADAR
      </div>
      <div
        style={{
          fontFamily: fontFamilies.body,
          fontWeight: fontWeights.medium,
          fontSize: sizes.logoSubline,
          letterSpacing: "0.2em",
          lineHeight: 1,
          color: roles.muted,
          whiteSpace: "nowrap",
        }}
      >
        GLOBAL STARTUP &amp; INVESTMENT INTELLIGENCE
      </div>
    </div>
  );
};
