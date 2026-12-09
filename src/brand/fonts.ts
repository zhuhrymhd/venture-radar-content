/**
 * Font loading via @remotion/google-fonts.
 *
 * Import this module once (Root.tsx does) so fonts are registered before any
 * composition renders. Remotion waits for the fonts automatically
 * (delayRender), so text never renders in a fallback font.
 *
 * Only the weights and subsets we actually use are loaded, to keep renders fast.
 */

import { loadFont as loadSourceSerif4 } from "@remotion/google-fonts/SourceSerif4";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { fontFamilies } from "./tokens";

const headline = loadSourceSerif4("normal", {
  weights: ["400", "600", "700"],
  subsets: ["latin", "latin-ext"],
});

const body = loadInter("normal", {
  weights: ["400", "500", "600", "700"],
  subsets: ["latin", "latin-ext"],
});

// Guard: tokens.ts hard-codes the family names so it can stay DOM-free.
// Warn loudly if the package ever registers them under a different name.
for (const [role, loaded, expected] of [
  ["headline", headline.fontFamily, fontFamilies.headline],
  ["body", body.fontFamily, fontFamilies.body],
] as const) {
  if (loaded !== expected) {
    console.warn(
      `[fonts] ${role} font registered as "${loaded}" but tokens.ts expects "${expected}". Update fontFamilies in tokens.ts.`,
    );
  }
}

export const fonts = {
  headline: headline.fontFamily,
  body: body.fontFamily,
} as const;

/** Resolves when every brand font has loaded. */
export const waitForFonts = () =>
  Promise.all([headline.waitUntilDone(), body.waitUntilDone()]);
