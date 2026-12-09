# content/

One JSON file per post. It is the input to the render pipeline.

Naming: `YYYY-MM-DD-<format>-<slug>.json`, e.g. `2026-12-10-funding-alert-acme.json`.

The exact schema per format is defined in step 5. Every file must already follow the editorial rules in `AGENTS.md`:

- `format`: which editorial format to use (e.g. `"funding-alert"`).
- `sources`: **required**, a non-empty array of source URLs.
- Funding posts also need: verified amount **and** currency, stage, investors (only if confirmed), announcement date, and at least one source URL.
- Facts and analysis/opinion are kept in separate fields.
- No rumours. If it isn't confirmed, it doesn't go in.
