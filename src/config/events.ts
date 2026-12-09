/**
 * EVENT RADAR vocabulary: audiences and curated hashtags (CamelCase, no
 * near-duplicates). Region hashtags come from REGIONS in ./funding.ts.
 */

export const AUDIENCES = {
  founders: { label: "Founders" },
  investors: { label: "Investors" },
  "tech executives": { label: "Tech executives" },
  mixed: { label: "Mixed audience" },
} as const;

export type Audience = keyof typeof AUDIENCES;
export const AUDIENCE_IDS = Object.keys(AUDIENCES) as [Audience, ...Audience[]];

export const EVENT_HASHTAGS = {
  core: ["#TechEvents", "#StartupEvents"],
  /** Added when the audience appears in the list. */
  audience: {
    founders: "#Founders",
    investors: "#VentureCapital",
    "tech executives": "#TechLeadership",
    mixed: null,
  } as Record<Audience, string | null>,
  general: ["#Startups", "#TechNews", "#Networking"],
  min: 5,
  max: 8,
} as const;

/** Look-ahead window for EVENT RADAR, in days (6 weeks). */
export const EVENT_WINDOW_DAYS = 42;
