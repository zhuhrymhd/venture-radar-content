/** Post-level info every template receives next to its own props. */
export type SlideContext = {
  postId: string;
  /** 0-based slide index. */
  index: number;
  /** Seed for this slide's BackgroundLoop: post id + slide index. */
  seed: string;
  /** Post sources (names shown on the Outro). */
  sources: { name: string; url: string; date: string }[];
  /** Render the final state (static posts / stills). */
  isStatic?: boolean;
};
