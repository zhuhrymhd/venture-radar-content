#!/usr/bin/env node
// Component tests (run in the real renderer, with the real fonts):
//   npm test
//
// 1. Test-HeadlineFit: auto-fit shrinks long text, keeps short text at max,
//    throws on text that can't fit, accent parsing, money formatting.
//    The composition throws if any assertion fails. Writes a report PNG.
// 2. Test-HeadlineOverflow: a <Headline> with impossible text must FAIL to
//    render, with an error that names the text.
// 3. Test-StatGridOverflow: a StatGrid tile label that passes the schema but
//    can't fit its tile must FAIL to render, naming the text.

import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const ROOT = join(import.meta.dirname, "..");
const OUT = join(ROOT, "out", "review");
await mkdir(OUT, { recursive: true });

const serveUrl = await bundle({ entryPoint: join(ROOT, "src", "index.ts"), publicDir: join(ROOT, "public") });
let failures = 0;

// 1 -------------------------------------------------------------------------
try {
  const composition = await selectComposition({ serveUrl, id: "Test-HeadlineFit" });
  await renderStill({
    serveUrl,
    composition,
    output: join(OUT, "test-headline-fit.png"),
    overwrite: true,
    onBrowserLog: (log) => {
      if (log.text.startsWith("[test]")) console.log(log.text.replace("[test] ", "  "));
    },
  });
  console.log("✓ Test-HeadlineFit passed → out/review/test-headline-fit.png");
} catch (e) {
  failures++;
  console.error("✗ Test-HeadlineFit failed:\n", e.message);
}

// 2 -------------------------------------------------------------------------
const IMPOSSIBLE = "Northwind AI, a Rotterdam-based freight compliance start-up";
try {
  const composition = await selectComposition({ serveUrl, id: "Test-HeadlineOverflow" });
  await renderStill({ serveUrl, composition, output: join(OUT, ".overflow-should-not-exist.png"), overwrite: true });
  failures++;
  console.error("✗ Test-HeadlineOverflow: render succeeded, but impossible text should throw.");
} catch (e) {
  const msg = String(e.message);
  if (msg.includes("Headline text does not fit") && msg.includes(IMPOSSIBLE)) {
    const line = msg.split("\n").find((l) => l.includes("does not fit")) ?? msg;
    console.log(`✓ Test-HeadlineOverflow: render failed as expected:\n  ${line.trim().slice(0, 220)}…`);
  } else {
    failures++;
    console.error("✗ Test-HeadlineOverflow failed with an unexpected error:\n", msg);
  }
}

// 3 -------------------------------------------------------------------------
const IMPOSSIBLE_STAT_LABEL = "WWWWWWWWWW WWWWWWWWWW WWWWWWWWWW WWWWWWWWWW WWWWWWWWWW";
try {
  const composition = await selectComposition({ serveUrl, id: "Test-StatGridOverflow" });
  await renderStill({ serveUrl, composition, output: join(OUT, ".statgrid-overflow-should-not-exist.png"), overwrite: true });
  failures++;
  console.error("✗ Test-StatGridOverflow: render succeeded, but the impossible label should throw.");
} catch (e) {
  const msg = String(e.message);
  if (msg.includes("StatGrid label text does not fit") && msg.includes(IMPOSSIBLE_STAT_LABEL)) {
    const line = msg.split("\n").find((l) => l.includes("does not fit")) ?? msg;
    console.log(`✓ Test-StatGridOverflow: render failed as expected:\n  ${line.trim().slice(0, 220)}…`);
  } else {
    failures++;
    console.error("✗ Test-StatGridOverflow failed with an unexpected error:\n", msg);
  }
}

console.log(failures ? `\n${failures} test(s) failed.` : "\nAll component tests passed.");
process.exit(failures ? 1 : 0);
