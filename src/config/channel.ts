/**
 * Channel settings used by templates (e.g. the Outro).
 */
export const channel = {
  name: "Tech & Venture Radar",
  /**
   * Instagram handle shown on the Outro ("Follow @handle"), e.g. "@techventureradar".
   * null = not decided yet: the Outro hides the Follow line. Never invent one.
   */
  handle: null as string | null,
  /** Default Outro line. Editorial, no sales message. */
  tagline: "Daily funding news for founders, tech and VC",
} as const;

/** True when a real handle is set (not null, empty or a "[…]" placeholder). */
export const handleIsSet = (handle: string | null = channel.handle): handle is string =>
  Boolean(handle && handle.trim() && !handle.includes("["));
