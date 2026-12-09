/**
 * Seeded, deterministic random numbers.
 *
 * Compositions must render the same pixels for the same frame every time
 * (Remotion renders frames in parallel, out of order). Never use Math.random()
 * in anything that renders; create an Rng from a seed instead.
 */

export type Seed = string | number;
export type Rng = () => number;

/** FNV-1a hash of the seed's string form → 32-bit unsigned int. */
export const hashSeed = (seed: Seed): number => {
  const s = String(seed);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

/** Mulberry32 PRNG: fast, good enough for visuals. Returns floats in [0, 1). */
export const createRng = (seed: Seed): Rng => {
  let a = hashSeed(seed);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Derive an independent child seed, e.g. one stream per layer. */
export const subSeed = (seed: Seed, key: string): string => `${seed}:${key}`;

export const range = (rng: Rng, min: number, max: number): number => min + (max - min) * rng();

export const int = (rng: Rng, min: number, maxInclusive: number): number =>
  Math.floor(range(rng, min, maxInclusive + 1));

export const pick = <T,>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length)];

export const chance = (rng: Rng, p: number): boolean => rng() < p;

/** Standard normal sample (Box–Muller). */
export const gaussian = (rng: Rng): number => {
  const u = Math.max(rng(), 1e-9);
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
