/**
 * Shared constants for the background loop asset.
 * The MP4s in public/backgrounds/ are rendered with these values; templates
 * read them to loop the video correctly.
 */

/** Length of one seamless loop, in seconds. */
export const BACKGROUND_LOOP_SECONDS = 30;

export type BackgroundVariant = "4x5" | "9x16";

/** Rendered asset per canvas (paths relative to public/). */
export const BACKGROUND_FILES: Record<BackgroundVariant, string> = {
  "4x5": "backgrounds/bg-loop-4x5.mp4",
  "9x16": "backgrounds/bg-loop-9x16.mp4",
};

/** Default seed of the rendered asset. Change it only to make a new look. */
export const BACKGROUND_DEFAULT_SEED = "tvr-network-v1";
