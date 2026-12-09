/**
 * Channel settings used by templates (e.g. the Outro).
 * TODO: replace the placeholder handle once the Instagram account exists.
 */
export const channel = {
  name: "Tech & Venture Radar",
  /** Instagram handle shown on the Outro. Placeholder until confirmed. */
  handle: "@[HANDLE]",
  /** Default Outro line. Editorial, no sales message. */
  tagline: "Daily funding news for founders, tech and VC",
} as const;

export const HANDLE_IS_PLACEHOLDER = channel.handle.includes("[");
