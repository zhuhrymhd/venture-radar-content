/**
 * Draws one frame of the network background onto a 2D canvas.
 * Layers, back to front: gradient → far particles → network lines + nodes →
 * near lights → streaks → grain.
 */

import { rgba } from "../lib/color";
import type { BackgroundPalette } from "./palette";
import { position, streakState, twinkle, type Scene } from "./scene";
import type { SpriteSet } from "./sprites";

export type DrawOptions = {
  theta: number;
  speed: number;
  glow: number;
  grain: number;
  palette: BackgroundPalette;
};

const LINE_BUCKETS = 24;

const drawSprite = (
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  diameter: number,
  alpha: number,
) => {
  if (alpha <= 0.002 || diameter <= 0.5) return;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(sprite, x - diameter / 2, y - diameter / 2, diameter, diameter);
};

const drawBackdrop = (ctx: CanvasRenderingContext2D, scene: Scene, palette: BackgroundPalette) => {
  const { width: W, height: H, focus } = scene;
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;

  // a. Radial gradient: deep navy around the focus → near-black navy at the edges.
  const cx = focus.x * W;
  const cy = focus.y * H;
  const R = Math.hypot(W, H) * 0.8;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
  g.addColorStop(0, palette.base);
  g.addColorStop(0.35, mix(palette.base, palette.edge, 0.4));
  g.addColorStop(0.8, palette.edge);
  g.addColorStop(1, palette.edge);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Faint wide navy glow behind the dense area, for depth.
  const g2 = ctx.createRadialGradient(cx, cy, 0, cx, cy, W * 0.6);
  g2.addColorStop(0, rgba(palette.glowField, 0.28));
  g2.addColorStop(0.5, rgba(palette.glowField, 0.1));
  g2.addColorStop(1, rgba(palette.glowField, 0));
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);
};

export const drawFrame = (
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  sprites: SpriteSet,
  grain: HTMLCanvasElement | null,
  { theta, speed, glow, grain: grainAmount, palette }: DrawOptions,
) => {
  const { u } = scene;
  drawBackdrop(ctx, scene, palette);

  ctx.globalCompositeOperation = "lighter";

  // b. Far layer -------------------------------------------------------------
  for (const p of scene.far) {
    const { x, y } = position(p, theta, speed * 0.6);
    drawSprite(ctx, sprites.bokeh[p.color], x, y, p.r * 2, p.alpha * twinkle(p, theta));
  }

  // c. Network ------------------------------------------------------------------
  const pos = scene.nodes.map((n) => position(n, theta, speed));
  const tw = scene.nodes.map((n) => twinkle(n, theta));
  const L = scene.linkDistance;
  const L2 = L * L;

  // Bucket lines by colour + alpha so each bucket is a single stroke() call.
  const buckets: Path2D[][] = [[], []];
  for (let c = 0; c < 2; c++) for (let b = 0; b < LINE_BUCKETS; b++) buckets[c][b] = new Path2D();
  const used: boolean[][] = [new Array(LINE_BUCKETS).fill(false), new Array(LINE_BUCKETS).fill(false)];

  for (let i = 0; i < scene.nodes.length; i++) {
    const a = scene.nodes[i];
    const pa = pos[i];
    for (let j = i + 1; j < scene.nodes.length; j++) {
      const b = scene.nodes[j];
      const pb = pos[j];
      const dx = pa.x - pb.x;
      const dy = pa.y - pb.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= L2) continue;
      const fade = Math.pow(1 - Math.sqrt(d2) / L, 1.7);
      const softness = a.soft || b.soft ? 0.35 : 1;
      const bright = Math.min(a.bright * tw[i], b.bright * tw[j]);
      const alpha = fade * softness * (0.12 + 0.88 * bright);
      const level = Math.min(LINE_BUCKETS - 1, Math.floor(alpha * LINE_BUCKETS));
      if (level <= 0) continue;
      const color = a.color === 1 && b.color === 1 ? 1 : 0;
      buckets[color][level].moveTo(pa.x, pa.y);
      buckets[color][level].lineTo(pb.x, pb.y);
      used[color][level] = true;
    }
  }

  const lineColors = [palette.primary, palette.secondary];
  ctx.lineCap = "round";
  ctx.globalAlpha = 1;
  // Glow pass (wide, faint), then core pass (thin, brighter).
  const passes: { width: number; alpha: number }[] = [
    { width: 4.2 * u, alpha: 0.16 * glow },
    { width: 1.15 * u, alpha: 0.78 },
  ];
  for (const pass of passes) {
    if (pass.alpha <= 0) continue;
    ctx.lineWidth = pass.width;
    for (let c = 0; c < 2; c++) {
      for (let b = 1; b < LINE_BUCKETS; b++) {
        if (!used[c][b]) continue;
        ctx.strokeStyle = rgba(lineColors[c], ((b + 0.5) / LINE_BUCKETS) * pass.alpha);
        ctx.stroke(buckets[c][b]);
      }
    }
  }

  // Nodes.
  for (let i = 0; i < scene.nodes.length; i++) {
    const n = scene.nodes[i];
    const { x, y } = pos[i];
    const level = (0.18 + 0.82 * n.bright) * tw[i];
    if (n.soft) {
      drawSprite(ctx, sprites.bokeh[n.color], x, y, n.r * 2, 0.16 * level);
    } else {
      drawSprite(ctx, sprites.glow[n.color], x, y, n.r * 14, 0.32 * level * glow);
      drawSprite(ctx, sprites.core[n.color], x, y, n.r * 2.6, 0.95 * level);
    }
  }

  // d. Near layer -----------------------------------------------------------------
  for (const n of scene.near) {
    const { x, y } = position(n, theta, speed * 1.3);
    if (n.kind === "glow") {
      drawSprite(ctx, sprites.glow[n.color], x, y, n.r * 2, n.alpha * glow);
    } else {
      drawSprite(ctx, sprites.bokeh[n.color], x, y, n.r * 2, n.alpha);
    }
  }

  // Light streaks.
  for (const s of scene.streaks) {
    const st = streakState(s, theta);
    const a = s.alpha * st.envelope;
    if (a <= 0.003) continue;
    const hx = (s.dirX * s.length) / 2;
    const hy = (s.dirY * s.length) / 2;
    const grad = ctx.createLinearGradient(st.x - hx, st.y - hy, st.x + hx, st.y + hy);
    grad.addColorStop(0, rgba(palette.primary, 0));
    grad.addColorStop(0.7, rgba(palette.secondary, a));
    grad.addColorStop(0.9, rgba(palette.highlight, a));
    grad.addColorStop(1, rgba(palette.highlight, 0));
    ctx.globalAlpha = 1;
    ctx.strokeStyle = grad;
    for (const [w, k] of [
      [6 * u, 0.18 * glow],
      [1.3 * u, 1],
    ] as const) {
      ctx.globalAlpha = Math.min(1, k);
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(st.x - hx, st.y - hy);
      ctx.lineTo(st.x + hx, st.y + hy);
      ctx.stroke();
    }
  }

  // Grain (static) ----------------------------------------------------------------------
  ctx.globalCompositeOperation = "source-over";
  if (grain && grainAmount > 0) {
    ctx.globalAlpha = 0.022 * grainAmount;
    ctx.drawImage(grain, 0, 0);
  }
  ctx.globalAlpha = 1;
};

/** Linear mix of two hex colours → hex. */
const mix = (a: string, b: string, t: number): string => {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ch = (shift: number) =>
    Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
};
