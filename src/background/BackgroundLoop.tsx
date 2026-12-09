/**
 * BackgroundLoop: what templates use for dark slides.
 *
 * Plays the pre-rendered loop from public/backgrounds/ (it never re-renders
 * the procedural scene). Each slide can look slightly different through
 * startOffsetSeconds / zoom / pan, and gets a dark gradient on the text side
 * so white text stays readable.
 */

import React from "react";
import { AbsoluteFill, Loop, OffthreadVideo, Sequence, staticFile, useVideoConfig } from "remotion";
import { useCanvasSize } from "../lib/canvas";
import { clamp, rgba } from "../lib/color";
import { createRng, subSeed, type Seed } from "../lib/random";
import { secondsToFrames } from "../lib/timing";
import { BACKGROUND_FILES, BACKGROUND_LOOP_SECONDS, type BackgroundVariant } from "./config";
import { defaultBackgroundPalette } from "./palette";

export type OverlaySide = "left" | "right" | "top" | "bottom" | "none";

export type BackgroundLoopProps = {
  /** Drives the default offset/zoom/pan. Use e.g. the post slug + slide index. */
  seed?: Seed;
  /** Which rendered file to play. Default: picked from the composition's aspect ratio. */
  variant?: BackgroundVariant;
  /** Where in the loop this slide starts. Default: derived from `seed`. */
  startOffsetSeconds?: number;
  /** 1.0–1.1. Default: derived from `seed` (1.02–1.08). */
  zoom?: number;
  /** Shift in px. Clamped so the video edge never shows. Default: derived from `seed`. */
  pan?: { x: number; y: number };
  /** Dark gradient on the text side. */
  overlay?: { side: OverlaySide; strength?: number };
  /** Must match the rendered file. */
  loopSeconds?: number;
};

const OVERLAY_DIRECTION: Record<Exclude<OverlaySide, "none">, string> = {
  left: "to right",
  right: "to left",
  top: "to bottom",
  bottom: "to top",
};

export const BackgroundLoop: React.FC<BackgroundLoopProps> = ({
  seed = 0,
  variant,
  startOffsetSeconds,
  zoom,
  pan,
  overlay = { side: "left", strength: 0.55 },
  loopSeconds = BACKGROUND_LOOP_SECONDS,
}) => {
  const { fps } = useVideoConfig();
  const { width, height } = useCanvasSize();
  const rng = createRng(subSeed(seed, "bg-loop"));
  const seedOffset = rng();
  const seedZoom = rng();
  const seedPanX = rng() * 2 - 1;
  const seedPanY = rng() * 2 - 1;

  const loopFrames = secondsToFrames(loopSeconds, fps);
  const v: BackgroundVariant = variant ?? (height / width > 1.5 ? "9x16" : "4x5");

  const z = clamp(zoom ?? 1.02 + seedZoom * 0.06, 1, 1.1);
  const maxX = ((z - 1) / 2) * width;
  const maxY = ((z - 1) / 2) * height;
  const px = clamp(pan?.x ?? seedPanX * maxX * 0.8, -maxX, maxX);
  const py = clamp(pan?.y ?? seedPanY * maxY * 0.8, -maxY, maxY);

  const offsetSec = startOffsetSeconds ?? seedOffset * loopSeconds;
  const offsetFrames = ((secondsToFrames(offsetSec, fps) % loopFrames) + loopFrames) % loopFrames;

  const strength = clamp(overlay.strength ?? 0.55);
  const shade = defaultBackgroundPalette.edge;

  return (
    <AbsoluteFill style={{ backgroundColor: shade, overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${px}px, ${py}px) scale(${z})` }}>
        {/* Negative `from` shifts the timeline so the loop starts mid-way. */}
        <Sequence from={-offsetFrames} layout="none">
          <Loop durationInFrames={loopFrames} layout="none">
            <OffthreadVideo
              src={staticFile(BACKGROUND_FILES[v])}
              muted
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </Loop>
        </Sequence>
      </AbsoluteFill>
      {overlay.side !== "none" && strength > 0 ? (
        <AbsoluteFill
          style={{
            background: `linear-gradient(${OVERLAY_DIRECTION[overlay.side]}, ${rgba(shade, strength)} 0%, ${rgba(
              shade,
              strength * 0.65,
            )} 35%, ${rgba(shade, 0)} 72%)`,
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};
