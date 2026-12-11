# templates/

Slide templates: full 1080×1350 layouts built only from `src/components/`. No editorial logic beyond the data rules (computed totals, analysis labelling).

- `schemas.ts`: zod props schema per template (strict). Prop types are inferred from these.
- `registry.tsx`: template name → component, schema, kind (`dark` / `data` / `outro`).
- `context.ts`: `SlideContext` (post id, index, background seed, sources).
- `DarkHero`, `DarkStatement`, `LightFacts`, `LightRanking`, `LightText`, `LightEventList`, `LightFundList`, `LightStatGrid`, `Outro`.

See AGENTS.md → "Templates" for what each one contains. Add a template only when a format needs it. One idea per slide.
