/**
 * NetworkBackground: the procedural source of the shared background loop.
 *
 * A deep-navy space with one bright hero cluster of turquoise/cyan nodes and
 * lines on the focus side, a sparse network elsewhere, navy haze, soft beams,
 * bloom, and depth (sharp nodes, blurred bokeh). Rendered once to MP4 by
 * `npm run render:backgrounds`. Templates play the MP4 via <BackgroundLoop>,
 * not this component.
 *
 * Why Canvas 2D (not @remotion/three): the scene is flat 2D (points, lines,
 * soft discs). Canvas gives additive "lighter" blending natively, cached
 * gradient sprites give cheap depth blur, and it renders fast and identically
 * in headless Chrome without depending on WebGL/GPU support.
 *
 * Deterministic: everything comes from `seed`. Seamless: all motion is a
 * periodic function of θ = frame / loopFrames · 2π with integer harmonics.
 */

import React, { useLayoutEffect, useMemo, useRef } from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { loopPhase } from "../lib/loop";
import type { Seed } from "../lib/random";
import { secondsToFrames } from "../lib/timing";
import { BACKGROUND_DEFAULT_SEED, BACKGROUND_LOOP_SECONDS } from "./config";
import { drawFrame } from "./draw";
import { defaultBackgroundPalette, type BackgroundPalette } from "./palette";
import { buildScene, type Focus } from "./scene";
import { createBloomBuffers, createGrain, createSprites } from "./sprites";

export type NetworkBackgroundProps = {
  /** Same seed → same background, frame for frame. */
  seed?: Seed;
  /** Loop length in seconds. Composition duration should match. */
  loopSeconds?: number;
  /** Particle count multiplier (1 = default, 0.5 = sparse, 1.5 = dense). */
  density?: number;
  /** Motion multiplier. Scales path size, so the loop stays closed. */
  speed?: number;
  /** Glow/halo intensity multiplier (0 = no glow). */
  glow?: number;
  /** Bloom pass strength: blurred copy of the bright layer added back (0 = off). */
  bloom?: number;
  /** Static film grain amount (0 = off). Helps against banding. */
  grain?: number;
  /** Number of slow light streaks (0–2). */
  streaks?: number;
  /** Number of soft light beams near the hero cluster (0–2). */
  beams?: number;
  /** Colours. Defaults derive from the brand tokens. */
  palette?: BackgroundPalette;
  /** Where the network is densest/brightest. The opposite side stays calm for text. */
  focus?: Focus;
};

export const networkBackgroundDefaults: Required<NetworkBackgroundProps> = {
  seed: BACKGROUND_DEFAULT_SEED,
  loopSeconds: BACKGROUND_LOOP_SECONDS,
  density: 1,
  speed: 1,
  glow: 1,
  bloom: 1,
  grain: 1,
  streaks: 1,
  beams: 2,
  palette: defaultBackgroundPalette,
  focus: "right",
};

export const NetworkBackground: React.FC<NetworkBackgroundProps> = (props) => {
  const p = { ...networkBackgroundDefaults, ...props };
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const loopFrames = Math.max(1, secondsToFrames(p.loopSeconds, fps));
  const paletteKey = JSON.stringify(p.palette);

  const scene = useMemo(
    () =>
      buildScene({
        width,
        height,
        seed: p.seed,
        density: p.density,
        focus: p.focus,
        streaks: p.streaks,
        beams: p.beams,
      }),
    [width, height, p.seed, p.density, p.focus, p.streaks, p.beams],
  );
  const buffers = useMemo(() => createBloomBuffers(width, height), [width, height]);
  const sprites = useMemo(() => createSprites(p.palette), [paletteKey]);
  const grain = useMemo(
    () => (p.grain > 0 ? createGrain(width, height, p.seed) : null),
    [width, height, p.seed, p.grain > 0],
  );

  const theta = loopPhase(frame, loopFrames);

  useLayoutEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    drawFrame(ctx, scene, sprites, buffers, grain, {
      theta,
      speed: p.speed,
      glow: p.glow,
      bloom: p.bloom,
      grain: p.grain,
      palette: p.palette,
    });
  }, [theta, scene, sprites, buffers, grain, p.speed, p.glow, p.bloom, p.grain, paletteKey]);

  return (
    <AbsoluteFill style={{ backgroundColor: p.palette.edge }}>
      <canvas ref={canvasRef} width={width} height={height} style={{ width: "100%", height: "100%" }} />
    </AbsoluteFill>
  );
};
