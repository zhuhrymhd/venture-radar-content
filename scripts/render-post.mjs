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
// Validation (src/carousel/schema.ts) runs first, in the compositions'
// calculateMetadata. Any error stops the script before a frame is rendered.

import { mkdir, readdir, readFile, rm, stat } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";

const ROOT = join(import.meta.dirname, "..");
const argv = process.argv.slice(2);
const file = argv.find((a) => !a.startsWith("--"));
const crf = Number(argv.find((a) => a.startsWith("--crf="))?.split("=")[1] ?? 18);

const fail = (message) => {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
};

if (!file) fail("Usage: npm run render:post -- content/<file>.json");

// --- 1. Read + parse --------------------------------------------------------------------
const path = resolve(process.cwd(), file);
let post;
try {
  post = JSON.parse(await readFile(path, "utf8"));
} catch (e) {
  fail(e.code === "ENOENT" ? `File not found: ${file}` : `${file} is not valid JSON: ${e.message}`);
}

// --- 2. Bundle + validate (nothing rendered yet) ---------------------------------------
console.log("Bundling…");
const serveUrl = await bundle({ entryPoint: join(ROOT, "src", "index.ts"), publicDir: join(ROOT, "public") });

/** selectComposition runs calculateMetadata → validatePost. Errors surface here. */
const select = async (id, inputProps) => {
  try {
    return await selectComposition({ serveUrl, id, inputProps, logLevel: "error" });
  } catch (e) {
    const msg = String(e?.message ?? e)
      .split("\n")
      .filter((l) => !/^\s+at /.test(l))
      .join("\n")
      .trim();
    fail(`${relative(process.cwd(), path)} failed validation. Nothing was rendered.\n\n${msg}`);
  }
};

console.log(`Validating ${relative(process.cwd(), path)}…`);
const sheet = await select("ContactSheet", { post });
const slideComps = [];
for (let index = 0; index < post.slides.length; index++) {
  slideComps.push(await select("Slide", { post, index }));
}
console.log(`✓ Valid: "${post.id}", ${post.slides.length} slides (${post.slides.map((s) => s.template).join(" → ")})`);

// --- 3. Render ----------------------------------------------------------------------
const outDir = join(ROOT, "out", post.id);
await mkdir(outDir, { recursive: true });
// Remove stale slide files from earlier renders of this post (e.g. it had more slides).
for (const f of await readdir(outDir)) {
  if (/^slide-\d+\.mp4$/.test(f)) await rm(join(outDir, f));
}

const mb = async (p) => `${((await stat(p)).size / 1e6).toFixed(1)} MB`;

for (const [index, composition] of slideComps.entries()) {
  const name = `slide-${String(index + 1).padStart(2, "0")}.mp4`;
  const outputLocation = join(outDir, name);
  process.stdout.write(`Rendering ${name} (${post.slides[index].template}, ${composition.durationInFrames / composition.fps}s)…`);
  let last = -1;
  await renderMedia({
    serveUrl,
    composition,
    inputProps: { post, index },
    codec: "h264",
    crf,
    pixelFormat: "yuv420p",
    colorSpace: "bt709",
    imageFormat: "jpeg",
    jpegQuality: 95,
    muted: true,
    outputLocation,
    overwrite: true,
    logLevel: "error",
    onProgress: ({ progress }) => {
      const pct = Math.floor(progress * 10) * 10;
      if (pct !== last) {
        last = pct;
        process.stdout.write(pct % 50 === 0 ? ` ${pct}%` : ".");
      }
    },
  });
  console.log(` ${await mb(outputLocation)}`);
}

const cover = join(outDir, "cover.png");
await renderStill({
  serveUrl,
  composition: slideComps[0],
  inputProps: { post, index: 0 },
  frame: slideComps[0].durationInFrames - 1,
  output: cover,
  imageFormat: "png",
  overwrite: true,
  logLevel: "error",
});

const contact = join(outDir, "contact-sheet.png");
await renderStill({
  serveUrl,
  composition: sheet,
  inputProps: { post },
  frame: sheet.durationInFrames - 1,
  output: contact,
  imageFormat: "png",
  overwrite: true,
  logLevel: "error",
});

console.log(`\n✓ Done → ${relative(process.cwd(), outDir)}/`);
console.log(`  cover.png, contact-sheet.png, ${slideComps.length} slide videos`);
