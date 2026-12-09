/**
 * Font loading from LOCAL files in public/fonts/ (no network needed to render).
 *
 * Import this module once (Root.tsx does). @remotion/fonts wraps each load in
 * delayRender, so frames never render in a fallback font.
 *
 * The files are Google's variable fonts (one file per subset covers every
 * weight). We register only the weight range we use:
 *   - Source Serif 4: 400–700 (headline uses 700)
 *   - Inter:          400–700 (body 400, subhead 500, label 600)
 *
 * To add a subset or re-download: `node scripts/fetch-fonts.mjs`, then mirror
 * the change in FILES below.
 */

import { loadFont } from "@remotion/fonts";
import { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";
import { fontFamilies } from "./tokens";

// Unicode ranges as served by Google Fonts (identical for both families).
const UNICODE_RANGES = {
  latin:
    "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
  "latin-ext":
    "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
} as const;

type Subset = keyof typeof UNICODE_RANGES;

const FILES: { family: string; dir: string; prefix: string; weight: string }[] = [
  { family: fontFamilies.headline, dir: "source-serif-4", prefix: "source-serif-4", weight: "400 700" },
  { family: fontFamilies.body, dir: "inter", prefix: "inter", weight: "400 700" },
];

const SUBSETS: Subset[] = ["latin", "latin-ext"];

const loads = FILES.flatMap(({ family, dir, prefix, weight }) =>
  SUBSETS.map((subset) =>
    loadFont({
      family,
      url: staticFile(`fonts/${dir}/${prefix}-variable-${subset}.woff2`),
      weight,
      style: "normal",
      format: "woff2",
      display: "block",
      unicodeRange: UNICODE_RANGES[subset],
    }),
  ),
);

export const fonts = {
  headline: fontFamilies.headline,
  body: fontFamilies.body,
} as const;

/** Resolves when every brand font file has loaded. */
export const waitForFonts = () => Promise.all(loads);

let fontsReady = false;
const readyPromise = waitForFonts().then(() => {
  fontsReady = true;
});

/**
 * Returns true once every brand font has loaded, holding the frame (delayRender)
 * until then. Components that MEASURE text (auto-fit) must wait for this, or
 * they would measure the fallback font and pick the wrong size.
 */
export const useFontsLoaded = (): boolean => {
  const [loaded, setLoaded] = useState(fontsReady);
  const [handle] = useState(() => (fontsReady ? null : delayRender("Loading brand fonts")));
  useEffect(() => {
    if (handle === null) return;
    let cancelled = false;
    readyPromise.then(() => {
      if (!cancelled) setLoaded(true);
      continueRender(handle);
    });
    return () => {
      cancelled = true;
    };
  }, [handle]);
  return loaded;
};
