/**
 * INVESTOR WATCH limits: who is deploying capital, computed from the funding log
 * (rounds covered by Tech & Venture Radar, not the whole market) and the fund log.
 */

/** Fewer rounds in the period (after the focus filter) → no post. */
export const MIN_WATCH_ROUNDS = 10;
/** An investor needs at least this many rounds in the period to be ranked ("most active" means more than one). */
export const MIN_INVESTOR_ROUNDS = 2;
/** Investors on the ranking slide. */
export const WATCH_TOP_N = 5;
/** Longest period (days): a calendar month by default, a quarter at most. */
export const WATCH_MAX_PERIOD_DAYS = 92;

export const WATCH_OUTRO_TAGLINE = "Who is deploying capital, for founders, tech and VC";

export const WATCH_HASHTAGS = {
  /** Always first. */
  core: ["#InvestorWatch", "#VentureCapital"],
  general: ["#StartupFunding", "#Investing", "#Startups", "#Founders", "#TechNews"],
  min: 5,
  max: 8,
} as const;
