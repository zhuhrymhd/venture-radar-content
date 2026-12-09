// Renders a validated-or-not carousel post (object) to out/<post-id>/.
// Used by scripts/render-post.mjs and scripts/funding.ts.
//
// Validation runs first (the compositions' calculateMetadata → validatePost).
// If it fails, PostValidationError is thrown before any frame renders.

import { mkdir, readdir, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";

const ROOT = join(import.meta.dirname, "..", "..");

export class PostValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "PostValidationError";
  }
}

const cleanError = (e) =>
  String(e?.message ?? e)
    .split("\n")
    .filter((l) => !/^\s+at /.test(l))
    .join("\n")
    .trim();

const mb = async (p) => `${((await stat(p)).size / 1e6).toFixed(1)} MB`;

/**
 * @param {{ post: any, crf?: number, label?: string, log?: (s: string) => void }} options
 * @returns {Promise<{ outDir: string, slides: string[], cover: string, contactSheet: string }>}
 */
export async function renderPost({ post, crf = 18, label = "post", log = (s) => process.stdout.write(s) }) {
  log("Bundling…\n");
  const serveUrl = await bundle({ entryPoint: join(ROOT, "src", "index.ts"), publicDir: join(ROOT, "public") });

  const select = async (id, inputProps) => {
    try {
      return await selectComposition({ serveUrl, id, inputProps, logLevel: "error" });
    } catch (e) {
      throw new PostValidationError(`${label} failed validation. Nothing was rendered.\n\n${cleanError(e)}`);
    }
  };

  log(`Validating ${label}…\n`);
  const sheet = await select("ContactSheet", { post });
  const slideComps = [];
  for (let index = 0; index < post.slides.length; index++) slideComps.push(await select("Slide", { post, index }));
  log(`✓ Valid: "${post.id}", ${post.slides.length} slides (${post.slides.map((s) => s.template).join(" → ")})\n`);

  const outDir = join(ROOT, "out", post.id);
  await mkdir(outDir, { recursive: true });
  // Stale slide files from earlier renders of this post (e.g. it had more slides).
  for (const f of await readdir(outDir)) if (/^slide-\d+\.mp4$/.test(f)) await rm(join(outDir, f));

  const slides = [];
  for (const [index, composition] of slideComps.entries()) {
    const name = `slide-${String(index + 1).padStart(2, "0")}.mp4`;
    const outputLocation = join(outDir, name);
    log(`Rendering ${name} (${post.slides[index].template}, ${composition.durationInFrames / composition.fps}s)…`);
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
          log(pct % 50 === 0 ? ` ${pct}%` : ".");
        }
      },
    });
    log(` ${await mb(outputLocation)}\n`);
    slides.push(outputLocation);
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

  const contactSheet = join(outDir, "contact-sheet.png");
  await renderStill({
    serveUrl,
    composition: sheet,
    inputProps: { post },
    frame: sheet.durationInFrames - 1,
    output: contactSheet,
    imageFormat: "png",
    overwrite: true,
    logLevel: "error",
  });

  return { outDir, slides, cover, contactSheet };
}
