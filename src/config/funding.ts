/**
 * Funding vocabulary: stages, regions and the curated hashtag lists.
 * Hashtags are only ever chosen from this file and src/config/sectors.ts.
 * CamelCase, no near-duplicates (#StartupFunding, not also #Funding; #VentureCapital, not also #VC).
 */

export const STAGES = {
  "pre-seed": { label: "Pre-seed", phrase: "a pre-seed round", hashtag: "#PreSeed" },
  seed: { label: "Seed", phrase: "a seed round", hashtag: "#SeedFunding" },
  "series-a": { label: "Series A", phrase: "a Series A round", hashtag: "#SeriesA" },
  "series-b": { label: "Series B", phrase: "a Series B round", hashtag: "#SeriesB" },
  "series-c": { label: "Series C", phrase: "a Series C round", hashtag: "#SeriesC" },
  "series-d": { label: "Series D", phrase: "a Series D round", hashtag: "#SeriesD" },
  "series-e": { label: "Series E", phrase: "a Series E round", hashtag: "#SeriesE" },
  "series-f": { label: "Series F", phrase: "a Series F round", hashtag: "#SeriesF" },
  growth: { label: "Growth round", phrase: "a growth round", hashtag: "#GrowthEquity" },
  debt: { label: "Debt financing", phrase: "debt financing", hashtag: "#VentureDebt" },
  grant: { label: "Grant", phrase: "grant funding", hashtag: "#GrantFunding" },
  "undisclosed-stage": { label: "Funding round", phrase: "a funding round", hashtag: null },
} as const;

export type Stage = keyof typeof STAGES;
export const STAGE_IDS = Object.keys(STAGES) as [Stage, ...Stage[]];

export const REGIONS = {
  europe: { label: "Europe", hashtags: ["#EuropeanStartups"] },
  "north-america": { label: "North America", hashtags: ["#NorthAmericanStartups"] },
  "middle-east": { label: "Middle East", hashtags: ["#MENAStartups", "#MiddleEast"] },
  other: { label: null, hashtags: [] },
} as const;

export type Region = keyof typeof REGIONS;
export const REGION_IDS = Object.keys(REGIONS) as [Region, ...Region[]];

/** "global" (funds, spotlight markets): stands alone, never with other regions. No hashtags. */
export const GLOBAL_REGION = "global" as const;
export const REGION_OR_GLOBAL_IDS = [...REGION_IDS, GLOBAL_REGION] as const;
export type RegionOrGlobal = (typeof REGION_OR_GLOBAL_IDS)[number];

/** Hashtag selection for funding alerts. */
export const FUNDING_HASHTAGS = {
  /** Always first. */
  core: ["#StartupFunding"],
  /** Used, in order, to reach the minimum when sector/region/stage tags are few. */
  general: ["#VentureCapital", "#Startups", "#TechNews", "#Founders"],
  min: 5,
  max: 8,
} as const;
