/**
 * Seamless-loop helpers.
 *
 * Rule: every moving value in a looping composition is a periodic function of
 * the loop phase θ = (frame / loopFrames) · 2π, using INTEGER harmonics
 * (sin(k·θ + φ) with k ∈ ℤ). Then frame `loopFrames` is identical to frame 0,
 * and the video loops with no visible jump.
 */

export const TAU = Math.PI * 2;

/** Loop phase in [0, 2π). Wraps any frame (incl. negative) into the loop. */
export const loopPhase = (frame: number, loopFrames: number): number => {
  const f = ((frame % loopFrames) + loopFrames) % loopFrames;
  return (f / loopFrames) * TAU;
};

/** Periodic oscillation with an integer harmonic. Output in [-1, 1]. */
export const osc = (theta: number, harmonic: number, phase = 0): number =>
  Math.sin(Math.round(harmonic) * theta + phase);

/** Fractional part, always in [0, 1). */
export const fract = (x: number): number => x - Math.floor(x);
