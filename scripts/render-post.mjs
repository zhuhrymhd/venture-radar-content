#!/usr/bin/env node
// Renders one carousel post.
//
//   npm run render:post -- content/<file>.json
//   npm run render:post -- content/<file>.json --crf=20
//
// Output (out/ is git-ignored):
//   out/<post-id>/slide-01.mp4 … slide-NN.mp4   H.264, yuv420p, 1080x1350 @30fps, silent
//   out/<post-id>/cover.png                      final frame of slide 1
//   out/<post-id>/contact-sheet.png              final frames of all slides
//
// Validation (src/carousel/schema.ts) runs first. Any error stops the script
// before a frame is rendered.

import { readFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { renderPost } from "./lib/render-post.mjs";

const argv = process.argv.slice(2);
const file = argv.find((a) => !a.startsWith("--"));
const crf = Number(argv.find((a) => a.startsWith("--crf="))?.split("=")[1] ?? 18);

const fail = (message) => {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
};

if (!file) fail("Usage: npm run render:post -- content/<file>.json");

const path = resolve(process.cwd(), file);
let post;
try {
  post = JSON.parse(await readFile(path, "utf8"));
} catch (e) {
  fail(e.code === "ENOENT" ? `File not found: ${file}` : `${file} is not valid JSON: ${e.message}`);
}

try {
  const { outDir, slides } = await renderPost({ post, crf, label: relative(process.cwd(), path) });
  console.log(`\n✓ Done → ${relative(process.cwd(), outDir)}/`);
  console.log(`  cover.png, contact-sheet.png, ${slides.length} slide videos`);
} catch (e) {
  fail(e.name === "PostValidationError" ? e.message : String(e?.stack ?? e));
}
