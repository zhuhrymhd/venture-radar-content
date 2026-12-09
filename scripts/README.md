# scripts/

CLI scripts for the pipeline.

- `render.mjs`: **placeholder.** It will render a post from a content JSON:
  `npm run render -- content/2026-12-10-funding-alert-x.json` → `out/<post-slug>/`.

- `render-backgrounds.mjs` (`npm run render:backgrounds`): renders `public/backgrounds/bg-loop-4x5.mp4` and `bg-loop-9x16.mp4`. Options: `--only=4x5|9x16`, `--crf=16`.
- `test-components.mjs` (`npm test`): component tests in the real renderer (auto-fit, overflow error, accent parsing, money formatting). Writes `out/review/test-headline-fit.png`.
- `fetch-fonts.mjs` (`npm run fetch:fonts`): downloads the local font files into `public/fonts/`.

Planned: validate content JSON, batch-render posts.
