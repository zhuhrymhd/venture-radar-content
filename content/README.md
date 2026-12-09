# content/

One JSON file per carousel post. It is the input to `npm run render:post`.

Naming: `YYYY-MM-DD-<format>-<slug>.json`, e.g. `2026-12-10-funding-alert-acme.json`.

The shape (id, date, format, caption, sources, slides) and the validation rules are documented in `AGENTS.md` → "Carousel posts", and enforced by `src/carousel/schema.ts`. Every file must also follow the editorial rules in `AGENTS.md`:

- `sources`: **required**, each with `name`, `url` and `date`.
- Funding posts also need a verified amount **and** currency, stage, investors (only if confirmed), announcement date, and at least one source URL.
- Facts and analysis are kept apart: analysis goes on a `LightText` slide with `kind: "analysis"` and an "Analysis" label.
- Totals, counts and rankings are computed (`{{total}}`, `{{count}}`), never typed.
- No rumours. If it isn't confirmed, it doesn't go in.

Funding alerts are **generated** here by `npm run funding:build` from `data/funding/`; don't edit them by hand (edit the data file and rebuild).

`sample-funding-alert-northwind-ai.json` is generated from `data/funding/sample-northwind-ai.json` (fictional company, example.com URLs). It's a sample, not a post.
