/**
 * Funding vocabulary: stages, regions and the curated hashtag lists.
 * Hashtags are only ever chosen from this file and src/config/sectors.ts.
 */

export const STAGES = {
  "pre-seed": { label: "Pre-seed", phrase: "a pre-seed round", hashtag: "#preseed" },
  seed: { label: "Seed", phrase: "a seed round", hashtag: "#seedfunding" },
  "series-a": { label: "Series A", phrase: "a Series A round", hashtag: "#seriesa" },
  "series-b": { label: "Series B", phrase: "a Series B round", hashtag: "#seriesb" },
  "series-c": { label: "Series C", phrase: "a Series C round", hashtag: "#seriesc" },
  "series-d": { label: "Series D", phrase: "a Series D round", hashtag: "#seriesd" },
  "series-e": { label: "Series E", phrase: "a Series E round", hashtag: "#seriese" },
  "series-f": { label: "Series F", phrase: "a Series F round", hashtag: "#seriesf" },
  growth: { label: "Growth round", phrase: "a growth round", hashtag: "#growthequity" },
  debt: { label: "Debt financing", phrase: "debt financing", hashtag: "#venturedebt" },
  grant: { label: "Grant", phrase: "grant funding", hashtag: "#grantfunding" },
  "undisclosed-stage": { label: "Funding round", phrase: "a funding round", hashtag: null },
} as const;

export type Stage = keyof typeof STAGES;
export const STAGE_IDS = Object.keys(STAGES) as [Stage, ...Stage[]];

export const REGIONS = {
  europe: { label: "Europe", hashtags: ["#europeanstartups", "#techeurope"] },
  "north-america": { label: "North America", hashtags: ["#usstartups", "#northamerica"] },
  "middle-east": { label: "Middle East", hashtags: ["#menastartups", "#middleeast"] },
  other: { label: null, hashtags: [] },
} as const;

export type Region = keyof typeof REGIONS;
export const REGION_IDS = Object.keys(REGIONS) as [Region, ...Region[]];

/** Hashtag selection for funding alerts. */
export const FUNDING_HASHTAGS = {
  /** Always first. */
  core: ["#startupfunding"],
  /** Used, in order, to reach the minimum when sector/region/stage tags are few. */
  general: ["#venturecapital", "#startups", "#funding", "#vc"],
  min: 5,
  max: 8,
} as const;
