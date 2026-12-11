/**
 * VC MOVEMENT vocabulary: firm types, size types, fund stage focus and the
 * curated fund hashtags. Hashtags are only ever chosen from this file,
 * src/config/sectors.ts and the region tags in src/config/funding.ts.
 * CamelCase, no near-duplicates (#VentureCapital only, not also #VC).
 */

export const FIRM_TYPES = {
  vc: { label: "VC firm", phrase: "a venture capital firm", hashtag: null },
  cvc: { label: "Corporate VC", phrase: "a corporate venture capital investor", hashtag: "#CorporateVC" },
  growth: { label: "Growth investor", phrase: "a growth equity investor", hashtag: "#GrowthEquity" },
  pe: { label: "Private equity", phrase: "a private equity firm", hashtag: "#PrivateEquity" },
  sovereign: { label: "Sovereign investor", phrase: "a sovereign investor", hashtag: "#SovereignWealth" },
  "family-office": { label: "Family office", phrase: "a family office", hashtag: "#FamilyOffice" },
  accelerator: { label: "Accelerator", phrase: "an accelerator", hashtag: "#Accelerator" },
} as const;
export type FirmType = keyof typeof FIRM_TYPES;
export const FIRM_TYPE_IDS = Object.keys(FIRM_TYPES) as [FirmType, ...FirmType[]];

/**
 * What the fund figure measures. The most common mistake is mixing these up: a
 * target is money the firm hopes to raise, not money raised; a first close is
 * only part of the fund. Never write "raised" for a target or a hard cap.
 *
 *   label  BigNumber label and fact wording
 *   hero   slide 1 highlight
 *   raising  true while the fund is still being raised (target, hard cap)
 */
export const SIZE_TYPES = {
  target: { label: "Target", hero: "Target size", raising: true },
  "first-close": { label: "First close", hero: "First close", raising: true },
  "final-close": { label: "Final close", hero: "Final close", raising: false },
  "hard-cap": { label: "Hard cap", hero: "Hard cap", raising: true },
  commitment: { label: "Commitment", hero: "Commitment", raising: false },
} as const;
export type SizeType = keyof typeof SIZE_TYPES;
export const SIZE_TYPE_IDS = Object.keys(SIZE_TYPES) as [SizeType, ...SizeType[]];

/**
 * Headline / statement wording per size type, checked on the raw copy (before
 * placeholders are filled, so firm and fund names never trigger it).
 *   - close verbs ("raised", "closes", "secured") only for a first or final close;
 *   - commit verbs ("commits", "committed") only for a commitment;
 *   - a headline that shows {{size}} must name what the figure is (`required`),
 *     so "launches a $200M fund" can't pass for a target.
 */
export const SIZE_WORDING = {
  closeVerbs: /\b(raised|raises|closes|closed|secures|secured)\b/i,
  commitVerbs: /\b(commit|commits|committed|committing)\b/i,
  required: {
    target: { re: /\btarget(s|ed|ing)?\b/i, says: '"targeting" (e.g. "{{firm}} launches a fund targeting [[{{size}}]]")' },
    "first-close": { re: /\bfirst close\b/i, says: '"first close" (e.g. "{{firm}} holds a [[{{size}}]] first close")' },
    "final-close": { re: /\b(closes|closed|raises|raised|final close)\b/i, says: '"closes" or "raised" (e.g. "{{firm}} closes {{fund}} at [[{{size}}]]")' },
    "hard-cap": { re: /\bhard cap\b/i, says: '"hard cap" (e.g. "{{firm}} sets a [[{{size}}]] hard cap for {{fund}}")' },
    commitment: { re: /\b(commits|committed|commitment)\b/i, says: '"commits" (e.g. "{{firm}} commits [[{{size}}]] to {{fund}}")' },
  },
} as const satisfies { required: Record<SizeType, { re: RegExp; says: string }> } & Record<string, unknown>;

/** Size types that describe a close (closeDate is allowed only for these). */
export const CLOSE_SIZE_TYPES: readonly SizeType[] = ["first-close", "final-close"];

/** Slide 1 highlight for a corporate VC launching a new fund (not for closes). */
export const NEW_CVC_HERO = "New CVC fund";

/** Fund stage focus. `phrase` completes "The fund backs … companies". */
export const FUND_STAGES = {
  "pre-seed": { label: "Pre-seed", phrase: "pre-seed" },
  seed: { label: "Seed", phrase: "seed" },
  "early-stage": { label: "Early stage", phrase: "early-stage" },
  growth: { label: "Growth", phrase: "growth-stage" },
  "late-stage": { label: "Late stage", phrase: "late-stage" },
  /** Alone only: "companies at every stage". */
  "multi-stage": { label: "Multi-stage", phrase: "" },
} as const;
export type FundStage = keyof typeof FUND_STAGES;
export const FUND_STAGE_IDS = Object.keys(FUND_STAGES) as [FundStage, ...FundStage[]];

/** Fund region focus: the channel regions plus "global" (defined with the regions). */
export { GLOBAL_REGION } from "./funding";

/** Outro tagline for fund posts. */
export const FUND_OUTRO_TAGLINE = "New funds and capital moves for founders, tech and VC";

/** Hashtag selection for fund posts. */
export const FUND_HASHTAGS = {
  /** Always first. */
  core: ["#VentureCapital", "#NewFund"],
  /** Used, in order, to reach the minimum. */
  general: ["#Startups", "#TechNews", "#Founders", "#Investing"],
  min: 5,
  max: 8,
} as const;
