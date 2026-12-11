/**
 * TECH PULSE vocabulary: development types, regulation status and its wording
 * rules, source types, limits and the curated hashtags. Hashtags are only ever
 * chosen from this file and src/config/sectors.ts. CamelCase, no near-duplicates.
 */

import type { Sector } from "./sectors";

/**
 * What kind of change. Plain product announcements are not developments: a launch
 * belongs here only as a platform, cost or capability shift with a market effect.
 */
export const DEVELOPMENT_TYPES = {
  regulation: { label: "Regulation", hashtag: "#TechRegulation" },
  policy: { label: "Policy", hashtag: "#TechPolicy" },
  standard: { label: "Standard", hashtag: "#TechStandards" },
  "platform-shift": { label: "Platform shift", hashtag: null },
  "cost-shift": { label: "Cost shift", hashtag: null },
  "capability-shift": { label: "Capability shift", hashtag: null },
  "market-structure": { label: "Market structure", hashtag: "#MarketStructure" },
} as const;
export type DevelopmentType = keyof typeof DEVELOPMENT_TYPES;
export const DEVELOPMENT_TYPE_IDS = Object.keys(DEVELOPMENT_TYPES) as [DevelopmentType, ...DevelopmentType[]];

/** Types that go through a legal / formal process and so need a status. */
export const REGULATORY_TYPES: readonly DevelopmentType[] = ["regulation", "policy", "standard"];

/**
 * Status of a rule, policy or standard. Mixing these up is the most common
 * mistake: a proposal is not law, and an adopted rule may not apply yet.
 *   proposed   tabled, in consultation or draft; not adopted
 *   adopted    formally adopted / passed / published, but not applying yet (or no date set)
 *   in-force   applies now (effectiveDate on or before the post date)
 */
export const STATUSES = {
  proposed: { label: "Proposed" },
  adopted: { label: "Adopted" },
  "in-force": { label: "In force" },
} as const;
export type Status = keyof typeof STATUSES;
export const STATUS_IDS = Object.keys(STATUSES) as [Status, ...Status[]];

/**
 * Wording that must match the status (checked on headline, statement, highlight,
 * development text and the stats headline):
 *   - "adopted / passed / approved / enacted / signed into law / new rule…" never for a proposal;
 *   - "in force / in effect / took effect / now applies…" only when in force;
 *   - a proposal must say so in the headline or statement ("proposed", "proposal",
 *     "draft", "plans", "consultation").
 */
export const STATUS_WORDING = {
  adoptedWords:
    /\b(adopted|adopts|passed|passes|approved|approves|enacted|enacts|signed into law|finali[sz]ed|finali[sz]es|new (?:\p{L}+ )?(?:rules?|law|laws|regulation|standard|requirements?))\b/iu,
  inForceWords: /\b(in force|in effect|took effect|has taken effect|now applies|now apply|came into force|entered into force|kicked in|now enforced|now law)\b/i,
  proposalWords: /\b(propos(?:ed|es|al|als)|draft|plans?|planned|consult(?:s|ed|ation)?)\b/i,
} as const;

/**
 * Source types:
 *   official  a regulator, government, legislature, standards body or other official body
 *   company   a company's own announcement (for platform / cost / capability shifts)
 *   report    the ORIGINAL research report (stats from research must cite this, never coverage of it)
 *   media     press coverage
 * Every post needs at least 2 sources, at least one of them primary (official, company or report).
 * Key stats must cite a primary source.
 */
export const PULSE_SOURCE_TYPES = ["official", "company", "report", "media"] as const;
export const PRIMARY_SOURCE_TYPES: readonly string[] = ["official", "company", "report"];

/** The skill looks for developments from the last 7 days; the brief's priority sectors come first. */
export const PRIORITY_SECTORS: readonly Sector[] = [
  "ai",
  "saas",
  "cybersecurity",
  "fintech",
  "logistics",
  "deeptech",
  "climate",
  "energy",
  "healthtech",
  "robotics",
];

/** The same topic slug can't be posted again within 30 days (unless isUpdate). */
export const PULSE_DUPLICATE_WINDOW_DAYS = 30;

export const PULSE_MAX_SLIDES = 6;

export const PULSE_OUTRO_TAGLINE = "Technology shifts that move markets, for founders, tech and VC";

/** Hashtag selection for tech pulse posts. */
export const PULSE_HASHTAGS = {
  /** Always first. */
  core: ["#TechPulse"],
  /** Used, in order, to reach the minimum. */
  general: ["#TechNews", "#VentureCapital", "#Investing", "#Founders", "#TechTrends"],
  min: 5,
  max: 8,
} as const;
