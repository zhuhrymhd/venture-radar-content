/**
 * Scene generation for the network background. Pure data, no DOM.
 *
 * buildScene() creates every particle once from a seed. Per frame, the drawing
 * code calls position()/twinkle() with the loop phase θ ∈ [0, 2π). All motion
 * uses integer harmonics of θ, so the loop is seamless.
 *
 * Structure:
 *   - one HERO cluster: dense, bright, short links, on the focus side
 *   - a sparse FIELD network elsewhere: few nodes, longer and dimmer links
 *   - far bokeh dust, near soft lights, light beams and an optional streak
 */

import { clamp, smoothstep } from "../lib/color";
import { TAU, fract } from "../lib/loop";
import { chance, createRng, gaussian, pick, range, subSeed, type Rng, type Seed } from "../lib/random";

export type Focus = "right" | "center" | "left";

/** Reference canvas: counts and sizes are tuned for 1080×1350 and scaled. */
const REF_W = 1080;
const REF_AREA = 1080 * 1350;

/** Centre of the brightness/density field (normalised). */
const FOCUS_POINTS: Record<Focus, { x: number; y: number }> = {
  right: { x: 0.8, y: 0.68 },
  center: { x: 0.5, y: 0.55 },
  left: { x: 0.2, y: 0.68 },
};

/** Centre of the hero cluster (normalised). Hugs the edge on left/right. */
const HERO_POINTS: Record<Focus, { x: number; y: number }> = {
  right: { x: 0.87, y: 0.71 },
  center: { x: 0.5, y: 0.58 },
  left: { x: 0.13, y: 0.71 },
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
    /** Brightness 0..1 (composition bias, or cluster falloff for hero nodes). */
    bright: number;
    /** Core radius in px. */
    r: number;
    /** Out-of-focus node, drawn as a soft bokeh disc. */
    soft: boolean;
    color: ColorIndex;
    /** Link reach in px. A pair links when closer than the mean of both reaches. */
    reach: number;
    hero: boolean;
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

/** A soft, almost static light beam that sways and breathes slightly. */
export type Beam = {
  x: number;
  y: number;
  /** Rotation from vertical, radians. */
  angle: number;
  length: number;
  width: number;
  sway: number;
  swayK: number;
  swayP: number;
  breatheK: number;
  breatheP: number;
  alpha: number;
};

export type Scene = {
  width: number;
  height: number;
  /** Size unit: 1 at 1080px width. */
  u: number;
  focus: { x: number; y: number };
  hero: { x: number; y: number; radius: number };
  far: FarParticle[];
  nodes: NetNode[];
  near: NearLight[];
  streaks: Streak[];
  beams: Beam[];
};

export type SceneParams = {
  width: number;
  height: number;
  seed: Seed;
  density: number;
  focus: Focus;
  streaks: number;
  beams: number;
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

export const buildScene = ({ width, height, seed, density, focus, streaks, beams }: SceneParams): Scene => {
  const u = width / REF_W;
  const aspect = height / width;
  const areaScale = (width * height) / REF_AREA;
  const d = Math.max(0, density);
  const f = FOCUS_POINTS[focus];
  const h = HERO_POINTS[focus];
  const hero = { x: h.x * width, y: h.y * height, radius: 0.15 * width };

  // --- far layer: small, dim, blurred dust ---------------------------------
  const farRng = createRng(subSeed(seed, "far"));
  const far: FarParticle[] = Array.from({ length: Math.round(90 * d * areaScale) }, () => {
    const p = samplePoint(farRng, focus, aspect, 0.05, 0.18);
    return {
      ...makeMover(farRng, p.x * width, p.y * height, range(farRng, 8, 22) * u),
      ...makeTwinkle(farRng, 0.35),
      r: range(farRng, 3, 10) * u,
      alpha: range(farRng, 0.08, 0.28) * (0.15 + 0.85 * p.field),
      color: chance(farRng, 0.55) ? 1 : 0,
    };
  });

  // --- field network: sparse, long dim links --------------------------------
  const fieldRng = createRng(subSeed(seed, "field"));
  const fieldNodes: NetNode[] = Array.from({ length: Math.round(52 * d * areaScale) }, () => {
    const p = samplePoint(fieldRng, focus, aspect, 0.08, 0.05);
    const z = fieldRng();
    const soft = z > 0.88;
    return {
      ...makeMover(fieldRng, p.x * width, p.y * height, range(fieldRng, 18, 50) * u * (0.6 + 0.7 * z)),
      ...makeTwinkle(fieldRng, 0.3),
      bright: 0.15 + 0.6 * p.field,
      r: soft ? range(fieldRng, 6, 12) * u : range(fieldRng, 1.4, 2.8) * u,
      soft,
      color: chance(fieldRng, 0.7) ? 0 : 1,
      reach: 250 * u,
      hero: false,
    };
  });

  // --- hero cluster: dense, bright, short links -----------------------------------
  const heroRng = createRng(subSeed(seed, "hero"));
  const sx = 0.115 * width;
  const sy = 0.15 * width;
  const heroNodes: NetNode[] = Array.from({ length: Math.round(46 * d) }, () => {
    const gx = gaussian(heroRng);
    const gy = gaussian(heroRng);
    const falloff = Math.exp(-(gx * gx + gy * gy) / 2.4); // 1 at centre
    const soft = chance(heroRng, 0.14);
    return {
      ...makeMover(heroRng, hero.x + gx * sx, hero.y + gy * sy, range(heroRng, 8, 26) * u),
      ...makeTwinkle(heroRng, 0.25),
      bright: 0.62 + 0.38 * falloff,
      r: soft ? range(heroRng, 7, 15) * u : range(heroRng, 1.9, 4.2) * u * (0.8 + 0.4 * falloff),
      soft,
      color: chance(heroRng, 0.6) ? 0 : 1,
      reach: 128 * u,
      hero: true,
    };
  });

  // --- near layer: few big soft lights + out-of-focus discs ---------------------------
  const nearRng = createRng(subSeed(seed, "near"));
  const near: NearLight[] = [];
  for (let i = 0; i < 4; i++) {
    const x = clamp(h.x + gaussian(nearRng) * 0.16, -0.1, 1.1);
    const y = clamp(h.y + (gaussian(nearRng) * 0.16) / aspect, -0.1, 1.1);
    near.push({
      ...makeMover(nearRng, x * width, y * height, range(nearRng, 30, 70) * u),
      r: range(nearRng, 90, 200) * u,
      alpha: range(nearRng, 0.04, 0.08),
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
      alpha: range(nearRng, 0.05, 0.1) * (0.4 + 0.6 * p.field),
      kind: "bokeh",
      color: chance(nearRng, 0.5) ? 0 : 1,
    });
  }

  // --- light streaks (move across once per loop) ----------------------------------------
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
      alpha: range(streakRng, 0.16, 0.24),
    };
  });

  // --- beams near the cluster ----------------------------------------------------------------
  const beamRng = createRng(subSeed(seed, "beam"));
  const side = focus === "left" ? -1 : 1;
  const beamList: Beam[] = Array.from({ length: Math.max(0, Math.round(beams)) }, (_, i) => ({
    x: hero.x + side * (i === 0 ? range(beamRng, -0.1, -0.04) : range(beamRng, 0.02, 0.07)) * width,
    y: hero.y - range(beamRng, 0.05, 0.12) * height,
    angle: side * range(beamRng, 0.12, 0.3),
    length: height * range(beamRng, 1.0, 1.25),
    width: range(beamRng, 50, 90) * u,
    sway: range(beamRng, 10, 22) * u,
    swayK: 1,
    swayP: range(beamRng, 0, TAU),
    breatheK: pick(beamRng, [1, 2]),
    breatheP: range(beamRng, 0, TAU),
    alpha: range(beamRng, 0.055, 0.085),
  }));

  return {
    width,
    height,
    u,
    focus: f,
    hero,
    far,
    nodes: [...fieldNodes, ...heroNodes],
    near,
    streaks: streakList,
    beams: beamList,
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

/** Beam offset and brightness at θ (periodic). */
export const beamState = (b: Beam, theta: number) => ({
  dx: b.sway * Math.sin(b.swayK * theta + b.swayP),
  alpha: b.alpha * (0.75 + 0.25 * Math.sin(b.breatheK * theta + b.breatheP)),
});
