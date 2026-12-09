#!/usr/bin/env node
// Placeholder render script.
//
// Planned usage (not implemented yet):
//   npm run render -- content/2026-12-10-funding-alert-x.json
//
// It will: read + validate the content JSON, pick the format composition,
// render each slide to out/<post-slug>/ via @remotion/renderer.
//
// Until then, render the placeholder composition directly:
//   npx remotion render Placeholder out/placeholder.mp4

console.log(
  [
    "render: not implemented yet (built in a later step).",
    "To test rendering now, run:",
    "  npx remotion render Placeholder out/placeholder.mp4",
  ].join("\n"),
);
