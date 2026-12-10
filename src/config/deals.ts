/**
 * DEAL WATCH vocabulary: deal types, statuses, figure types and the curated
 * deal hashtags. Hashtags are only ever chosen from this file,
 * src/config/sectors.ts and the region tags in src/config/funding.ts.
 * CamelCase, no near-duplicates (#MergersAndAcquisitions only, not also #MandA or #Acquisition).
 */

export const DEAL_TYPES = {
  acquisition: { label: "Acquisition", hashtags: ["#MergersAndAcquisitions"] },
  merger: { label: "Merger", hashtags: ["#MergersAndAcquisitions"] },
  ipo: { label: "IPO", hashtags: ["#IPO"] },
  spac: { label: "SPAC listing", hashtags: ["#SPAC"] },
  "secondary-sale": { label: "Secondary sale", hashtags: ["#SecondarySale"] },
} as const;
export type DealType = keyof typeof DEAL_TYPES;
export const DEAL_TYPE_IDS = Object.keys(DEAL_TYPES) as [DealType, ...DealType[]];

export const DEAL_STATUSES = {
  announced: { label: "Announced" },
  "pending-approval": { label: "Pending approval" },
  completed: { label: "Completed" },
  listed: { label: "Listed" },
  withdrawn: { label: "Withdrawn" },
} as const;
export type DealStatus = keyof typeof DEAL_STATUSES;
export const DEAL_STATUS_IDS = Object.keys(DEAL_STATUSES) as [DealStatus, ...DealStatus[]];

/** Which statuses each deal type can have. */
export const STATUSES_BY_TYPE: Record<DealType, readonly DealStatus[]> = {
  acquisition: ["announced", "pending-approval", "completed", "withdrawn"],
  merger: ["announced", "pending-approval", "completed", "withdrawn"],
  ipo: ["announced", "pending-approval", "listed", "withdrawn"],
  spac: ["announced", "pending-approval", "completed", "listed", "withdrawn"],
  "secondary-sale": ["announced", "pending-approval", "completed", "withdrawn"],
};

/**
 * What a disclosed figure measures. Never mix them up: a valuation is not a
 * deal value, and money raised in an IPO is not the company's valuation.
 */
export const FIGURE_TYPES = {
  dealValue: { label: "Deal value" },
  amountRaised: { label: "Raised in IPO" },
  valuation: { label: "Valuation" },
} as const;
export type FigureType = keyof typeof FIGURE_TYPES;
export const FIGURE_TYPE_IDS = Object.keys(FIGURE_TYPES) as [FigureType, ...FigureType[]];

/** Which figure types each deal type can carry. */
export const FIGURES_BY_TYPE: Record<DealType, readonly FigureType[]> = {
  acquisition: ["dealValue"],
  merger: ["dealValue"],
  ipo: ["amountRaised", "valuation"],
  spac: ["amountRaised", "valuation"],
  "secondary-sale": ["dealValue", "valuation"],
};

/** BigNumber label per figure type and deal type ("Raised in IPO" is "Raised in SPAC deal" for SPACs). */
export const figureLabel = (figure: FigureType, dealType: DealType): string =>
  figure === "amountRaised" && dealType === "spac" ? "Raised in SPAC deal" : FIGURE_TYPES[figure].label;

/** Outro tagline for deal posts (the channel default is about funding news). */
export const DEAL_OUTRO_TAGLINE = "Tech deals, IPOs and exits for founders, tech and VC";

/** Hashtag selection for deal posts. */
export const DEAL_HASHTAGS = {
  /**
   * Only when the target / listing company is a startup or venture-backed
   * private company (data field startupExit: true). These also turn on the
   * startup region tags (#EuropeanStartups …). Never for established or listed
   * companies.
   */
  startupExit: ["#Exit", "#VentureCapital"],
  /** Used, in order, to reach the minimum. Neutral for any company. */
  general: ["#TechNews", "#TechIndustry", "#BusinessNews", "#Dealmaking"],
  min: 5,
  max: 8,
} as const;
