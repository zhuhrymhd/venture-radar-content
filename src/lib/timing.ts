/** Frame/second conversions. */

export const secondsToFrames = (seconds: number, fps: number): number => Math.round(seconds * fps);

export const framesToSeconds = (frames: number, fps: number): number => frames / fps;
