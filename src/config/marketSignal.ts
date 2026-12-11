/**
 * MARKET SIGNAL vocabulary and limits: one emerging investment theme, computed
 * from the funding log (rounds covered by Tech & Venture Radar, not the whole market).
 */

/** Fewer matching rounds in the window → no signal ("not enough evidence"). */
export const MIN_SIGNAL_ROUNDS = 5;
/** Window length limits (days, inclusive): long enough to mean something, short enough to be recent. */
export const SIGNAL_WINDOW_DAYS = { min: 28, max: 184 } as const;
/** The same theme slug can't be posted again within 30 days (unless isUpdate). */
export const SIGNAL_DUPLICATE_WINDOW_DAYS = 30;
/** Example rounds on the ranking slide. */
export const SIGNAL_TOP_EXAMPLES = 5;

/**
 * Direction words, checked on the headline, statement and highlight against the
 * computed change vs the previous period: "more" / "rising" only when the count
 * went up (or the theme is new), "fewer" / "cooling" only when it went down.
 */
export const SIGNAL_WORDING = {
  up: /\b(more|rising|rises|rose|growing|grows|grew|increas\w*|accelerat\w*|surg\w*|jump\w*|climb\w*|gaining|gains|momentum|heating)\b/i,
  down: /\b(fewer|less|falling|falls|fell|declin\w*|cooling|cools|cooled|slow\w*|drop\w*|shrink\w*|shrank|retreat\w*)\b/i,
} as const;

export const SIGNAL_OUTRO_TAGLINE = "Investment themes from the rounds we track, for founders, tech and VC";

export const SIGNAL_HASHTAGS = {
  /** Always first. */
  core: ["#MarketSignal", "#VentureCapital"],
  /** Used, in order, to reach the minimum. */
  general: ["#StartupFunding", "#TechTrends", "#Investing", "#Startups", "#TechNews"],
  min: 5,
  max: 8,
} as const;
