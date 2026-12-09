/**
 * Pre-rendered soft sprites. Drawing a cached gradient sprite with drawImage is
 * much faster than ctx.filter = "blur()" per particle and gives the same look.
 */

import { hexToRgb } from "../lib/color";
import { createRng, type Seed } from "../lib/random";
import type { BackgroundPalette } from "./palette";

export type SpriteSet = {
  /** Gaussian-like glow, for halos and big near lights. */
  glow: [HTMLCanvasElement, HTMLCanvasElement];
  /** Out-of-focus disc with a faint rim (lens bokeh). */
  bokeh: [HTMLCanvasElement, HTMLCanvasElement];
  /** Small sharp node core with a hot centre. */
  core: [HTMLCanvasElement, HTMLCanvasElement];
  /** Soft vertical light beam, fading to both ends and both sides. */
  beam: HTMLCanvasElement;
};

/** Offscreen buffers for the bloom pass. */
export type BloomBuffers = {
  /** Full-res emissive layer (lines, nodes, streaks). */
  emissive: HTMLCanvasElement;
  /** 1/4-res tight bloom. */
  small: HTMLCanvasElement;
  /** 1/8-res wide bloom. */
  wide: HTMLCanvasElement;
};

export const createBloomBuffers = (width: number, height: number): BloomBuffers => {
  const sized = (w: number, h: number) => {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };
  return {
    emissive: sized(width, height),
    small: sized(width / 4, height / 4),
    wide: sized(width / 8, height / 8),
  };
};

const beamSprite = (hex: string, hot: string): HTMLCanvasElement => {
  const w = 128;
  const h = 1024;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  // Across: soft band with a thin brighter core.
  const across = ctx.createLinearGradient(0, 0, w, 0);
  across.addColorStop(0, rgbaOf(hex, 0));
  across.addColorStop(0.3, rgbaOf(hex, 0.18));
  across.addColorStop(0.46, rgbaOf(hex, 0.45));
  across.addColorStop(0.5, rgbaOf(hot, 0.6));
  across.addColorStop(0.54, rgbaOf(hex, 0.45));
  across.addColorStop(0.7, rgbaOf(hex, 0.18));
  across.addColorStop(1, rgbaOf(hex, 0));
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, w, h);
  // Along: fade out at both ends, brightest a bit below the middle.
  ctx.globalCompositeOperation = "destination-in";
  const along = ctx.createLinearGradient(0, 0, 0, h);
  along.addColorStop(0, "rgba(0,0,0,0)");
  along.addColorStop(0.35, "rgba(0,0,0,0.55)");
  along.addColorStop(0.6, "rgba(0,0,0,1)");
  along.addColorStop(0.85, "rgba(0,0,0,0.4)");
  along.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = along;
  ctx.fillRect(0, 0, w, h);
  return c;
};

const SIZE = 256;

const makeCanvas = (size: number) => {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  return c;
};

const radialSprite = (stops: [number, string][]): HTMLCanvasElement => {
  const c = makeCanvas(SIZE);
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(SIZE / 2, SIZE / 2, 0, SIZE / 2, SIZE / 2, SIZE / 2);
  for (const [o, col] of stops) g.addColorStop(o, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
  return c;
};

const rgbaOf = (hex: string, a: number) => {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};

const glowSprite = (hex: string) =>
  radialSprite([
    [0, rgbaOf(hex, 1)],
    [0.12, rgbaOf(hex, 0.62)],
    [0.3, rgbaOf(hex, 0.24)],
    [0.55, rgbaOf(hex, 0.07)],
    [0.8, rgbaOf(hex, 0.015)],
    [1, rgbaOf(hex, 0)],
  ]);

const bokehSprite = (hex: string) =>
  radialSprite([
    [0, rgbaOf(hex, 0.5)],
    [0.62, rgbaOf(hex, 0.55)],
    [0.84, rgbaOf(hex, 0.72)],
    [0.93, rgbaOf(hex, 0.25)],
    [1, rgbaOf(hex, 0)],
  ]);

const coreSprite = (hex: string, hot: string) =>
  radialSprite([
    [0, rgbaOf(hot, 1)],
    [0.22, rgbaOf(hot, 0.95)],
    [0.42, rgbaOf(hex, 0.9)],
    [0.62, rgbaOf(hex, 0.3)],
    [1, rgbaOf(hex, 0)],
  ]);

export const createSprites = (p: BackgroundPalette): SpriteSet => ({
  glow: [glowSprite(p.primary), glowSprite(p.secondary)],
  bokeh: [bokehSprite(p.primary), bokehSprite(p.secondary)],
  core: [coreSprite(p.primary, p.highlight), coreSprite(p.secondary, p.highlight)],
  beam: beamSprite(p.secondary, p.highlight),
});

/**
 * Static film grain (same every frame). Breaks up gradient banding in the
 * H.264 encode and adds a subtle, organic texture. Static grain costs almost
 * no bitrate because it doesn't change between frames.
 */
export const createGrain = (width: number, height: number, seed: Seed): HTMLCanvasElement => {
  const c = makeCanvas(1);
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(width, height);
  const rng = createRng(`${seed}:grain`);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.floor(rng() * 256);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
};
