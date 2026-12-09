/**
 * Draws one frame of the network background onto a 2D canvas.
 *
 * Back to front:
 *   1. backdrop: radial gradient, navy haze behind the hero cluster, darker top-left
 *   2. far bokeh dust
 *   3. hero core glow + light beams
 *   4. EMISSIVE layer (lines, nodes, streaks) drawn to a buffer, composited, then
 *      BLOOM: the buffer is downsampled + blurred twice and added back ("lighter")
 *   5. near soft lights and out-of-focus discs
 *   6. static grain
 */

import { rgba } from "../lib/color";
import type { BackgroundPalette } from "./palette";
import { beamState, position, streakState, twinkle, type Scene } from "./scene";
import type { BloomBuffers, SpriteSet } from "./sprites";

export type DrawOptions = {
  theta: number;
  speed: number;
  glow: number;
  bloom: number;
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
  const { width: W, height: H, hero } = scene;
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;

  // Radial gradient centred on the hero cluster: deep navy → near-black navy.
  // The far corner (top-left for focus "right") ends up the darkest.
  const R = Math.hypot(W, H) * 0.85;
  const g = ctx.createRadialGradient(hero.x, hero.y, 0, hero.x, hero.y, R);
  g.addColorStop(0, palette.base);
  g.addColorStop(0.35, mix(palette.base, palette.edge, 0.45));
  g.addColorStop(0.75, palette.edge);
  g.addColorStop(1, palette.edge);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Navy haze behind the cluster (two falloffs: wide and soft, tighter and denser).
  const haze = (radius: number, alpha: number) => {
    const hg = ctx.createRadialGradient(hero.x, hero.y, 0, hero.x, hero.y, radius);
    hg.addColorStop(0, rgba(palette.glowField, alpha));
    hg.addColorStop(0.45, rgba(palette.glowField, alpha * 0.45));
    hg.addColorStop(1, rgba(palette.glowField, 0));
    ctx.fillStyle = hg;
    ctx.fillRect(0, 0, W, H);
  };
  haze(W * 0.95, 0.3);
  haze(W * 0.45, 0.32);

  // Keep the text corner darkest: soft dark vignette on the side opposite the hero.
  const cx = hero.x > W / 2 ? 0 : W;
  const vg = ctx.createRadialGradient(cx, 0, 0, cx, 0, W * 1.05);
  vg.addColorStop(0, rgba(palette.edge, 0.65));
  vg.addColorStop(0.6, rgba(palette.edge, 0.25));
  vg.addColorStop(1, rgba(palette.edge, 0));
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
};

/** Lines, node halos/cores and streaks. Drawn into the emissive buffer. */
const drawEmissive = (
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  sprites: SpriteSet,
  { theta, speed, glow, palette }: DrawOptions,
) => {
  const { u, nodes } = scene;
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, scene.width, scene.height);
  ctx.globalCompositeOperation = "lighter";

  const pos = nodes.map((n) => position(n, theta, n.hero ? speed * 0.8 : speed));
  const tw = nodes.map((n) => twinkle(n, theta));

  // Bucket lines by colour + alpha so each bucket is one stroke() call.
  const buckets: Path2D[][] = [[], []];
  for (let c = 0; c < 2; c++) for (let b = 0; b < LINE_BUCKETS; b++) buckets[c][b] = new Path2D();
  const used: boolean[][] = [new Array(LINE_BUCKETS).fill(false), new Array(LINE_BUCKETS).fill(false)];

  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    const pa = pos[i];
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      const L = (a.reach + b.reach) / 2;
      const pb = pos[j];
      const dx = pa.x - pb.x;
      const dy = pa.y - pb.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= L * L) continue;
      const fade = Math.pow(1 - Math.sqrt(d2) / L, 1.6);
      const softness = a.soft || b.soft ? 0.3 : 1;
      const bright = Math.min(a.bright * tw[i], b.bright * tw[j]);
      const alpha = fade * softness * bright * (a.hero && b.hero ? 1 : 0.75);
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
  ctx.lineWidth = 1.2 * u;
  for (let c = 0; c < 2; c++) {
    for (let b = 1; b < LINE_BUCKETS; b++) {
      if (!used[c][b]) continue;
      ctx.strokeStyle = rgba(lineColors[c], ((b + 0.5) / LINE_BUCKETS) * 0.85);
      ctx.stroke(buckets[c][b]);
    }
  }

  // Nodes.
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    const { x, y } = pos[i];
    const level = n.bright * tw[i];
    if (n.soft) {
      drawSprite(ctx, sprites.bokeh[n.color], x, y, n.r * 2, 0.2 * level);
    } else {
      drawSprite(ctx, sprites.glow[n.color], x, y, n.r * 10, 0.28 * level * glow);
      drawSprite(ctx, sprites.core[n.color], x, y, n.r * 3, Math.min(1, 1.15 * level));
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
    ctx.lineWidth = 1.3 * u;
    ctx.beginPath();
    ctx.moveTo(st.x - hx, st.y - hy);
    ctx.lineTo(st.x + hx, st.y + hy);
    ctx.stroke();
  }
};

/** Downsample + blur the emissive buffer into the bloom buffers. */
const buildBloom = (buffers: BloomBuffers) => {
  const { emissive, small, wide } = buffers;
  const s = small.getContext("2d")!;
  s.globalCompositeOperation = "source-over";
  s.clearRect(0, 0, small.width, small.height);
  s.filter = "blur(3px)"; // ≈ 12px at full res
  s.drawImage(emissive, 0, 0, small.width, small.height);
  s.filter = "none";

  const w = wide.getContext("2d")!;
  w.globalCompositeOperation = "source-over";
  w.clearRect(0, 0, wide.width, wide.height);
  w.filter = "blur(5px)"; // ≈ 40px at full res
  w.drawImage(small, 0, 0, wide.width, wide.height);
  w.filter = "none";
};

export const drawFrame = (
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  sprites: SpriteSet,
  buffers: BloomBuffers,
  grain: HTMLCanvasElement | null,
  opts: DrawOptions,
) => {
  const { theta, speed, glow, bloom, grain: grainAmount, palette } = opts;
  const { width: W, height: H, hero } = scene;

  // 1. Backdrop.
  drawBackdrop(ctx, scene, palette);

  ctx.globalCompositeOperation = "lighter";

  // 2. Far dust.
  for (const p of scene.far) {
    const { x, y } = position(p, theta, speed * 0.6);
    drawSprite(ctx, sprites.bokeh[p.color], x, y, p.r * 2, p.alpha * twinkle(p, theta));
  }

  // 3. Hero core glow (breathes very slowly) + beams.
  const breathe = 0.92 + 0.08 * Math.sin(theta + 0.7);
  drawSprite(ctx, sprites.glow[0], hero.x, hero.y, hero.radius * 5.2, 0.13 * glow * breathe);
  drawSprite(ctx, sprites.glow[1], hero.x, hero.y, hero.radius * 2.2, 0.16 * glow * breathe);

  for (const b of scene.beams) {
    const st = beamState(b, theta);
    ctx.save();
    ctx.translate(b.x + st.dx, b.y);
    ctx.rotate(b.angle);
    ctx.globalAlpha = Math.min(1, st.alpha * glow);
    ctx.drawImage(sprites.beam, -b.width / 2, -b.length / 2, b.width, b.length);
    ctx.restore();
  }

  // 4. Emissive layer + bloom.
  const ectx = buffers.emissive.getContext("2d")!;
  drawEmissive(ectx, scene, sprites, opts);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 1;
  ctx.drawImage(buffers.emissive, 0, 0);
  if (bloom > 0) {
    buildBloom(buffers);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.globalAlpha = Math.min(1, 0.95 * bloom);
    ctx.drawImage(buffers.small, 0, 0, W, H);
    ctx.globalAlpha = Math.min(1, 0.85 * bloom);
    ctx.drawImage(buffers.wide, 0, 0, W, H);
  }

  // 5. Near layer.
  for (const n of scene.near) {
    const { x, y } = position(n, theta, speed * 1.3);
    if (n.kind === "glow") {
      drawSprite(ctx, sprites.glow[n.color], x, y, n.r * 2, n.alpha * glow);
    } else {
      drawSprite(ctx, sprites.bokeh[n.color], x, y, n.r * 2, n.alpha);
    }
  }

  // 6. Grain (static).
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
  const ch = (shift: number) => Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, "0")}`;
};
