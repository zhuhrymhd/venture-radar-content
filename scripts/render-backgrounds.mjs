#!/usr/bin/env node
// Renders the shared background loops to public/backgrounds/.
//
//   npm run render:backgrounds              # both variants
//   npm run render:backgrounds -- --only=4x5
//   npm run render:backgrounds -- --crf=20  # quality/size trade-off (lower = better, bigger)
//
// Agents normally DON'T run this: templates reuse the committed MP4s.
// Re-render only when the background engine or its defaults change.

import { stat } from "node:fs/promises";
import { join } from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";

const ROOT = join(import.meta.dirname, "..");
const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, "").split("=");
    return [k, v ?? true];
  }),
);

const VARIANTS = [
  { id: "Background-4x5", file: "bg-loop-4x5.mp4", key: "4x5" },
  { id: "Background-9x16", file: "bg-loop-9x16.mp4", key: "9x16" },
].filter((v) => !args.only || v.key === args.only);

if (VARIANTS.length === 0) {
  console.error(`Unknown --only=${args.only}. Use 4x5 or 9x16.`);
  process.exit(1);
}

const crf = Number(args.crf ?? 16);

console.log("Bundling…");
const serveUrl = await bundle({
  entryPoint: join(ROOT, "src", "index.ts"),
  publicDir: join(ROOT, "public"),
});

for (const v of VARIANTS) {
  const outputLocation = join(ROOT, "public", "backgrounds", v.file);
  const composition = await selectComposition({ serveUrl, id: v.id });
  console.log(
    `\nRendering ${v.id} → public/backgrounds/${v.file} (${composition.width}x${composition.height}, ${composition.durationInFrames} frames @ ${composition.fps}fps, crf ${crf})`,
  );
  let last = -1;
  await renderMedia({
    serveUrl,
    composition,
    codec: "h264",
    crf,
    x264Preset: "slow",
    pixelFormat: "yuv420p",
    colorSpace: "bt709",
    imageFormat: "png", // lossless intermediate frames: no JPEG banding in dark gradients
    muted: true,
    outputLocation,
    overwrite: true,
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 100);
      if (pct % 10 === 0 && pct !== last) {
        last = pct;
        process.stdout.write(`${pct}% `);
      }
    },
  });
  const { size } = await stat(outputLocation);
  console.log(`\nDone: ${(size / 1024 / 1024).toFixed(1)} MB`);
}
