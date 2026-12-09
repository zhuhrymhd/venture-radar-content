#!/usr/bin/env node
// One-off helper: downloads the brand fonts into public/fonts/ so rendering
// works offline. The files are committed; you only need to re-run this to add
// a weight or subset.
//
//   node scripts/fetch-fonts.mjs
//
// Source: Google Fonts (fonts.gstatic.com), the same files @remotion/google-fonts
// would load at render time. Licence: SIL Open Font License 1.1 (OFL.txt copied
// next to each family).
//
// After changing weights/subsets here, mirror the change in src/brand/fonts.ts.

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { getInfo as serifInfo } from "@remotion/google-fonts/SourceSerif4";
import { getInfo as interInfo } from "@remotion/google-fonts/Inter";

const OUT = join(import.meta.dirname, "..", "public", "fonts");
const SUBSETS = ["latin", "latin-ext"];

const FAMILIES = [
  {
    dir: "source-serif-4",
    filePrefix: "source-serif-4",
    info: serifInfo(),
    weights: ["400", "600", "700"],
    license: "https://raw.githubusercontent.com/google/fonts/main/ofl/sourceserif4/OFL.txt",
  },
  {
    dir: "inter",
    filePrefix: "inter",
    info: interInfo(),
    weights: ["400", "500", "600", "700"],
    license: "https://raw.githubusercontent.com/google/fonts/main/ofl/inter/OFL.txt",
  },
];

const download = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}: ${url}`);
  return Buffer.from(await res.arrayBuffer());
};

for (const fam of FAMILIES) {
  const dir = join(OUT, fam.dir);
  await mkdir(dir, { recursive: true });
  for (const subset of SUBSETS) {
    // Google serves one *variable* font per subset: every weight URL points to
    // the same file. Download it once and check that assumption still holds.
    const urls = new Set(fam.weights.map((w) => fam.info.fonts.normal[w][subset]));
    const bufs = await Promise.all([...urls].map(download));
    const unique = new Set(bufs.map((b) => b.toString("base64")));
    if (unique.size !== 1) {
      throw new Error(
        `${fam.dir}/${subset}: weights are no longer one variable file. Store per-weight files and update fonts.ts.`,
      );
    }
    const file = `${fam.filePrefix}-variable-${subset}.woff2`;
    await writeFile(join(dir, file), bufs[0]);
    console.log(`${fam.dir}/${file}  ${(bufs[0].length / 1024).toFixed(1)} KB (weights ${fam.weights.join(", ")})`);
  }
  await writeFile(join(dir, "OFL.txt"), await download(fam.license));
  console.log(`${fam.dir}/OFL.txt`);
}

// Print unicode ranges so fonts.ts can stay in sync.
console.log("\nunicode ranges:");
for (const sub of SUBSETS) {
  console.log(`${sub}: ${interInfo().unicodeRanges[sub]}`);
}
