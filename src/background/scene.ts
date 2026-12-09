/**
 * Scene generation for the network background. Pure data, no DOM.
 *
 * buildScene() creates every particle once from a seed. Per frame, the drawing
 * code calls position()/twinkle() with the loop phase θ ∈ [0, 2π). All motion
 * uses integer harmonics of θ, so the loop is seamless.
 */

import { clamp, smoothstep } from "../lib/color";
import { TAU, fract } from "../lib/loop";
import { chance, createRng, gaussian, pick, range, subSeed, type Rng, type Seed } from "../lib/random";

export type Focus = "right" | "center" | "left";

/** Reference canvas: counts and sizes are tuned for 1080×1350 and scaled. */
const REF_W = 1080;
const REF_AREA = 1080 * 1350;

/** Where the network is densest and brightest (normalised coordinates). */
const FOCUS_POINTS: Record<Focus, { x: number; y: number }> = {
  right: { x: 0.8, y: 0.68 },
  center: { x: 0.5, y: 0.55 },
  left: { x: 0.2, y: 0.68 },
};

/** A point that drifts on a closed Lissajous path. */
type Mover = {
  bx: number;
  by: number;
  ax: number;
  ay: number;
  kx: number;
  ky: number;
  px: number;
  py: number;
  ax2: number;
  ay2: number;
  kx2: number;
  ky2: number;
  px2: number;
  py2: number;
};

type Twinkle = { twK: number; twP: number; twDepth: number };

export type ColorIndex = 0 | 1; // 0 = primary, 1 = secondary

export type NetNode = Mover &
  Twinkle & {
    /** Brightness from the composition-bias field (0..1). */
    bright: number;
    /** Core radius in px. */
    r: number;
    /** Out-of-focus node, drawn as a soft bokeh disc. */
    soft: boolean;
    color: ColorIndex;
  };

export type FarParticle = Mover & Twinkle & { r: number; alpha: number; color: ColorIndex };

export type NearLight = Mover & {
  r: number;
  alpha: number;
  kind: "glow" | "bokeh";
  color: ColorIndex;
};

export type Streak = {
  cx: number;
  cy: number;
  dirX: number;
  dirY: number;
  length: number;
  travel: number;
  offset: number;
  alpha: number;
};

export type Scene = {
  width: number;
  height: number;
  /** Size unit: 1 at 1080px width. */
  u: number;
  focus: { x: number; y: number };
  far: FarParticle[];
  nodes: NetNode[];
  near: NearLight[];
  streaks: Streak[];
  /** Max line length between nodes, px. */
  linkDistance: number;
};

export type SceneParams = {
  width: number;
  height: number;
  seed: Seed;
  density: number;
  focus: Focus;
  streaks: number;
};

/** Composition-bias field: 1 near the focus, fading to ~0 on the calm side. */
export const biasField = (xn: number, yn: number, focus: Focus, aspect: number): number => {
  const f = FOCUS_POINTS[focus];
  const dx = xn - f.x;
  const dy = (yn - f.y) * aspect;
  const radial = Math.pow(clamp(1 - Math.hypot(dx, dy) / 1.0), 1.5);
  const side =
    focus === "right"
      ? smoothstep(0.08, 0.85, xn)
      : focus === "left"
        ? smoothstep(0.08, 0.85, 1 - xn)
        : 1 - 0.6 * Math.abs(xn - 0.5) * 2;
  return clamp(radial * (0.35 + 0.65 * side));
};

const makeMover = (rng: Rng, bx: number, by: number, amp: number): Mover => {
  const dir = range(rng, 0, TAU);
  const stretch = range(rng, 0.45, 1);
  return {
    bx,
    by,
    ax: amp * Math.abs(Math.cos(dir)) + amp * stretch * 0.4,
    ay: amp * Math.abs(Math.sin(dir)) + amp * stretch * 0.4,
    kx: pick(rng, [1, 1, 1, 2]),
    ky: pick(rng, [1, 1, 1, 2]),
    px: range(rng, 0, TAU),
    py: range(rng, 0, TAU),
    ax2: amp * range(rng, 0.1, 0.3),
    ay2: amp * range(rng, 0.1, 0.3),
    kx2: pick(rng, [2, 3]),
    ky2: pick(rng, [2, 3]),
    px2: range(rng, 0, TAU),
    py2: range(rng, 0, TAU),
  };
};

const makeTwinkle = (rng: Rng, depth: number): Twinkle => ({
  twK: pick(rng, [1, 2, 3, 4]),
  twP: range(rng, 0, TAU),
  twDepth: depth,
});

/**
 * Sample a normalised point, denser where the bias field is high.
 * `floor` keeps a few points on the calm side so it never looks empty.
 */
const samplePoint = (
  rng: Rng,
  focus: Focus,
  aspect: number,
  margin: number,
  floor: number,
): { x: number; y: number; field: number } => {
  for (let i = 0; i < 64; i++) {
    const x = range(rng, -margin, 1 + margin);
    const y = range(rng, -margin, 1 + margin);
    const field = biasField(clamp(x), clamp(y), focus, aspect);
    if (rng() < floor + (1 - floor) * field) return { x, y, field };
  }
  const f = FOCUS_POINTS[focus];
  return { x: f.x, y: f.y, field: 1 };
};

export const buildScene = ({ width, height, seed, density, focus, streaks }: SceneParams): Scene => {
  const u = width / REF_W;
  const aspect = height / width;
  const areaScale = (width * height) / REF_AREA;
  const d = Math.max(0, density);

  // --- far layer: small, dim, blurred -------------------------------------
  const farRng = createRng(subSeed(seed, "far"));
  const far: FarParticle[] = Array.from({ length: Math.round(110 * d * areaScale) }, () => {
    const p = samplePoint(farRng, focus, aspect, 0.05, 0.22);
    return {
      ...makeMover(farRng, p.x * width, p.y * height, range(farRng, 8, 22) * u),
      ...makeTwinkle(farRng, 0.35),
      r: range(farRng, 3, 10) * u,
      alpha: range(farRng, 0.1, 0.32) * (0.2 + 0.8 * p.field),
      color: chance(farRng, 0.55) ? 1 : 0,
    };
  });

  // --- network nodes --------------------------------------------------------
  const netRng = createRng(subSeed(seed, "net"));
  const nodes: NetNode[] = Array.from({ length: Math.round(140 * d * areaScale) }, () => {
    const p = samplePoint(netRng, focus, aspect, 0.08, 0.06);
    const z = netRng(); // depth 0 (far) … 1 (near)
    const soft = z > 0.86 || z < 0.1;
    return {
      ...makeMover(netRng, p.x * width, p.y * height, range(netRng, 16, 46) * u * (0.6 + 0.7 * z)),
      ...makeTwinkle(netRng, 0.3),
      bright: p.field,
      r: soft ? range(netRng, 6, 13) * u : range(netRng, 1.5, 3.4) * u * (0.75 + 0.5 * z),
      soft,
      color: chance(netRng, 0.7) ? 0 : 1,
    };
  });

  // --- near layer: big soft lights + a few out-of-focus discs ----------------
  const nearRng = createRng(subSeed(seed, "near"));
  const f = FOCUS_POINTS[focus];
  const near: NearLight[] = [];
  const glowCount = Math.max(3, Math.round(6 * Math.sqrt(areaScale)));
  for (let i = 0; i < glowCount; i++) {
    const x = clamp(f.x + gaussian(nearRng) * 0.22, -0.1, 1.1);
    const y = clamp(f.y + (gaussian(nearRng) * 0.22) / aspect, -0.1, 1.1);
    near.push({
      ...makeMover(nearRng, x * width, y * height, range(nearRng, 30, 70) * u),
      r: range(nearRng, 90, 230) * u,
      alpha: range(nearRng, 0.05, 0.11),
      kind: "glow",
      color: chance(nearRng, 0.6) ? 0 : 1,
    });
  }
  const discCount = Math.max(2, Math.round(4 * Math.sqrt(areaScale)));
  for (let i = 0; i < discCount; i++) {
    const p = samplePoint(nearRng, focus, aspect, 0.0, 0.0);
    near.push({
      ...makeMover(nearRng, p.x * width, p.y * height, range(nearRng, 40, 85) * u),
      r: range(nearRng, 16, 40) * u,
      alpha: range(nearRng, 0.05, 0.11) * (0.4 + 0.6 * p.field),
      kind: "bokeh",
      color: chance(nearRng, 0.5) ? 0 : 1,
    });
  }

  // --- light streaks -----------------------------------------------------------
  const streakRng = createRng(subSeed(seed, "streak"));
  const diag = Math.hypot(width, height);
  const streakList: Streak[] = Array.from({ length: Math.max(0, Math.round(streaks)) }, (_, i) => {
    const angle = range(streakRng, -0.62, -0.38); // rising towards the right
    return {
      cx: (f.x + range(streakRng, -0.12, 0.08)) * width,
      cy: (f.y + range(streakRng, -0.1, 0.1)) * height,
      dirX: Math.cos(angle),
      dirY: Math.sin(angle),
      length: range(streakRng, 0.32, 0.5) * width,
      travel: diag * 1.25,
      offset: fract(i / Math.max(1, streaks) + range(streakRng, 0, 0.3)),
      alpha: range(streakRng, 0.22, 0.34),
    };
  });

  return {
    width,
    height,
    u,
    focus: f,
    far,
    nodes,
    near,
    streaks: streakList,
    linkDistance: 160 * u,
  };
};

/** Position of a mover at loop phase θ. `speed` scales the path size (the loop stays closed). */
export const position = (m: Mover, theta: number, speed: number): { x: number; y: number } => ({
  x: m.bx + speed * (m.ax * Math.sin(m.kx * theta + m.px) + m.ax2 * Math.sin(m.kx2 * theta + m.px2)),
  y: m.by + speed * (m.ay * Math.cos(m.ky * theta + m.py) + m.ay2 * Math.cos(m.ky2 * theta + m.py2)),
});

/** Brightness multiplier in [1 - depth, 1], periodic over the loop. */
export const twinkle = (t: Twinkle, theta: number): number =>
  1 - t.twDepth * 0.5 * (1 + Math.sin(t.twK * theta + t.twP));

/** Streak progress (0..1) along its path; fades to 0 at both ends so the wrap is invisible. */
export const streakState = (s: Streak, theta: number) => {
  const t = fract(theta / TAU + s.offset);
  const envelope = Math.pow(Math.sin(Math.PI * t), 2);
  const along = (t - 0.5) * s.travel;
  return { x: s.cx + s.dirX * along, y: s.cy + s.dirY * along, envelope };
};
