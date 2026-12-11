/**
 * STARTUP SPOTLIGHT vocabulary: hook types, limits, source types, the
 * attribution rule and the curated hashtags. Hashtags are only ever chosen from
 * this file, src/config/sectors.ts and the stage / region tags in
 * src/config/funding.ts. CamelCase, no near-duplicates.
 */

/** Why now: the recent, sourced event that makes the company worth a profile. No hook, no spotlight. */
export const HOOK_TYPES = {
  funding: { label: "Funding round" },
  launch: { label: "Product launch" },
  expansion: { label: "Expansion" },
  customer: { label: "Notable customer" },
  partnership: { label: "Partnership" },
  award: { label: "Award" },
} as const;
export type HookType = keyof typeof HOOK_TYPES;
export const HOOK_TYPE_IDS = Object.keys(HOOK_TYPES) as [HookType, ...HookType[]];

/** The hook must have happened within this many days before the post date. */
export const HOOK_MAX_AGE_DAYS = 30;

/** The same company can't be spotlighted again within 12 months (unless isUpdate). */
export const SPOTLIGHT_DUPLICATE_WINDOW_DAYS = 365;

/** Profiles get a little more room than news posts. */
export const SPOTLIGHT_CAPTION_WORDS = { min: 50, max: 120 } as const;

export const SPOTLIGHT_MAX_SLIDES = 7;

/**
 * Source types for spotlights:
 *   company   the company's own site, blog, press release or founders' posts
 *   official  another party's own announcement (investor, customer, partner,
 *             award organiser, company registry)
 *   media     press coverage
 * Every spotlight needs at least one source that isn't the company's.
 */
export const SPOTLIGHT_SOURCE_TYPES = ["company", "official", "media"] as const;

/**
 * A claim backed only by a company source (problem, solution, business model,
 * traction, competitors) must say so in its own words: "the company says",
 * "according to Donna", "Donna says".
 */
export const ATTRIBUTION = /\b(says|said|states|stated|claims|claimed|reports|reported|according to)\b/i;

/** Roads2Rome / VentureFit Lens / the channel may appear only in the disclosure. */
export const OWN_BRANDS = /roads\s*2\s*rome|venture\s*fit|tech\s*&\s*venture\s*radar/i;

/** Paid placements are not allowed at all: a disclosure that describes one fails. */
export const PAID_PLACEMENT = /\b(paid|pays?|sponsor(ed|ship|s)?|advertis\w*|promoted|commission(ed)?)\b/i;

export const SPOTLIGHT_OUTRO_TAGLINE = "Startups worth knowing for founders, tech and VC";

/** Hashtag selection for spotlights. */
export const SPOTLIGHT_HASHTAGS = {
  /** Always first. */
  core: ["#StartupSpotlight", "#Startups"],
  /** Used, in order, to reach the minimum. */
  general: ["#TechNews", "#Founders", "#VentureCapital", "#Innovation"],
  min: 5,
  max: 8,
} as const;
