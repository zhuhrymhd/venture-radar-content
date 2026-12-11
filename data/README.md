# data/

Structured editorial input and logs. Committed.

- `funding/<YYYY-MM-DD>-<company-slug>.json`: one FUNDING ALERT data file per round (see AGENTS.md → "FUNDING ALERT format"). `sample-*.json` files are fictional samples (`"sample": true`).
- `funding-log.csv`: one row per rendered funding alert, written by `npm run funding:post` after a successful render (`status: rendered`); `npm run log:published -- <post-id>` marks it `published`. Used for the 90-day duplicate check and as the input of THE WEEK IN VC, MARKET SIGNAL and INVESTOR WATCH (`investors` / `one_liner` columns: `npm run log:backfill` fills older rows). Don't edit rows by hand; samples never go here (they log to `out/funding-log.sample.csv`).
- `deals/<YYYY-MM-DD>-<slug>.json` + `deal-log.csv`: DEAL WATCH data files and their log (180-day duplicate rule).
- `funds/<YYYY-MM-DD>-<firm-fund-slug>.json` + `fund-log.csv`: VC MOVEMENT data files and their log (180-day duplicate rule; feeds THE WEEK IN VC's "New funds this week").
- `spotlights/<YYYY-MM-DD>-<company-slug>.json` + `spotlight-log.csv`: STARTUP SPOTLIGHT data files and their log (12-month repeat rule). Samples log to `out/spotlight-log.sample.csv`.
- `tech-pulse/<YYYY-MM-DD>-<topic-slug>.json` + `tech-pulse-log.csv`: TECH PULSE data files and their log (30-day repeat rule per topic slug). Samples log to `out/tech-pulse-log.sample.csv`.
- `market-signal/<YYYY-MM-DD>-<theme-slug>.json` + `market-signal-log.csv`: MARKET SIGNAL theme files (a reproducible filter on the funding log) and their log (30-day repeat rule per theme). Samples log to `out/market-signal-log.sample.csv`.
- `investor-watch/<period-id>[-<focus>].json` + `investor-watch-log.csv`: optional INVESTOR WATCH notes (analysis, isUpdate) and the log (one post per period + focus). Samples log to `out/investor-watch-log.sample.csv`.
- `investor-aliases.json`: investor name variants → canonical names (`"a16z": "Andreessen Horowitz"`) and `distinct` pairs; used for every investor count.
- `fx/<rate-date>.json`: official FX rates (base USD) for a WEEK IN VC week (rate date = last business day of the week) or a MARKET SIGNAL window (dated inside the window).
- `week-in-vc/<monday>.json`: optional weekly note (analysis, `sectorWatch`).
- `events/<YYYY-MM-DD>-radar.json`: one EVENT RADAR data file per post; `sample-radar.json` is fictional.
- `samples/week-in-vc/`: fictional funding log, fund log, FX file and note for the WEEK IN VC sample (`npm run week:build -- 2026-11-30 --sample`); the funding log also backs the spotlight samples' funding-alert link.
- `samples/analysis/`: fictional funding log (Jun–Nov 2026, with `investors` and `one_liner`), fund log, FX file, alias file and investor watch note for the MARKET SIGNAL and INVESTOR WATCH samples. Never the real logs.
