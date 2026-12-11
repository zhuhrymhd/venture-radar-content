/** Shared helpers for the format CLIs (funding, deal, fund, spotlight, week, events). */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { renderPost } from "./render-post.mjs";

export const ROOT = join(import.meta.dirname, "..", "..");
export const rel = (p: string) => relative(process.cwd(), p);

export const fail = (message: string): never => {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
};

export const readJson = (path: string, label = rel(path)): unknown => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    const err = e as NodeJS.ErrnoException;
    return fail(err.code === "ENOENT" ? `File not found: ${label}` : `${label} is not valid JSON: ${err.message}`);
  }
};

export const options = (args: string[]) => ({
  flag: (name: string) => args.includes(`--${name}`),
  opt: (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split("=")[1],
});

/** Writes content/<id>.json + out/<id>/caption.txt; renders when `render`. */
export const writeAndMaybeRender = async (
  built: { postId: string; post: { slides: { template: string }[] }; caption: { text: string; words: number; hashtags: string[] } },
  o: { render: boolean; crf: number; buildHint: string },
) => {
  const contentPath = join(ROOT, "content", `${built.postId}.json`);
  writeFileSync(contentPath, `${JSON.stringify(built.post, null, 2)}\n`);
  const outDir = join(ROOT, "out", built.postId);
  mkdirSync(outDir, { recursive: true });
  const captionPath = join(outDir, "caption.txt");
  writeFileSync(captionPath, built.caption.text);
  console.log(`✓ Built ${built.post.slides.length} slides: ${built.post.slides.map((s) => s.template).join(" → ")}`);
  console.log(`  ${rel(contentPath)}`);
  console.log(`  ${rel(captionPath)} (${built.caption.words} words, ${built.caption.hashtags.length} hashtags)`);
  if (!o.render) {
    console.log(`\nNot rendered. To render: ${o.buildHint}`);
    return;
  }
  await renderPost({ post: built.post, crf: o.crf, label: rel(contentPath) });
  writeFileSync(captionPath, built.caption.text); // render-post clears stale files in out/<id>/
  console.log(`\n✓ Done → ${rel(outDir)}/ (slides, cover.png, contact-sheet.png, caption.txt)`);
};

export const KNOWN_ERRORS = [
  "PostValidationError",
  "CaptionLengthError",
  "CopyGuardError",
  "WeekDataError",
  "RadarCaptionError",
  "DataRuleError",
  "DuplicateError",
  "DealDuplicateError",
  "FundDuplicateError",
  "SpotlightDuplicateError",
  "FundingAlertLinkError",
  "PulseDuplicateError",
  "SignalDuplicateError",
  "SignalEvidenceError",
  "WatchDuplicateError",
  "WatchDataError",
  "CoverageError",
];

export const failFromError = (e: unknown): never => {
  const err = e as Error;
  return fail(KNOWN_ERRORS.includes(err.name) || err.message.startsWith("Invalid ") ? err.message : String(err.stack ?? err));
};
