# carousel/

The post model and its compositions.

- `schema.ts`: zod schema for a post JSON + `validatePost()` (lists every problem, with paths).
- `timing.ts`: slide durations (default 6s).
- `SlideRenderer.tsx`: renders slide N of a post with its template.
- `compositions.tsx`: `Slide`, `Post-Preview`, `ContactSheet` (they validate in `calculateMetadata`, so invalid input fails before rendering).

Rendered by `scripts/render-post.mjs` (`npm run render:post`).
