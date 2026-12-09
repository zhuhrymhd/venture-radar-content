import { secondsToFrames } from "../lib/timing";
import type { Slide } from "./schema";

/** Default slide length: entrance (~1.4s) then hold. */
export const SLIDE_DEFAULT_SECONDS = 6;

export const slideFrames = (slide: Slide, fps: number): number =>
  secondsToFrames(slide.durationSeconds ?? SLIDE_DEFAULT_SECONDS, fps);
