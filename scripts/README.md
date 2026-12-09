# scripts/

CLI scripts for the pipeline.

- `render-post.mjs` (`npm run render:post -- content/<file>.json`): validates the post (nothing renders if it's invalid), then writes `out/<post-id>/slide-NN.mp4`, `cover.png` and `contact-sheet.png`. Option: `--crf=18`.

- `render-backgrounds.mjs` (`npm run render:backgrounds`): renders `public/backgrounds/bg-loop-4x5.mp4` and `bg-loop-9x16.mp4`. Options: `--only=4x5|9x16`, `--crf=16`.
- `test-components.mjs` (`npm test`): tests in the real renderer (auto-fit, overflow error, accent parsing, money, totals/fx, rankings, carousel validation). Writes `out/review/test-headline-fit.png`.
- `fetch-fonts.mjs` (`npm run fetch:fonts`): downloads the local font files into `public/fonts/`.

Planned: batch-render posts.
