# data/

Structured editorial input and logs. Committed.

- `funding/<YYYY-MM-DD>-<company-slug>.json`: one FUNDING ALERT data file per round (see AGENTS.md → "FUNDING ALERT format"). `sample-*.json` files are fictional samples (`"sample": true`).
- `funding-log.csv`: one row per rendered funding alert, written by `npm run funding:post` after a successful render (`status: rendered`); `npm run log:published -- <post-id>` marks it `published`. Used for the 90-day duplicate check and as the only input of THE WEEK IN VC. Don't edit rows by hand; samples never go here (they log to `out/funding-log.sample.csv`).
- `deals/<YYYY-MM-DD>-<slug>.json` + `deal-log.csv`: DEAL WATCH data files and their log (180-day duplicate rule).
- `funds/<YYYY-MM-DD>-<firm-fund-slug>.json` + `fund-log.csv`: VC MOVEMENT data files and their log (180-day duplicate rule; feeds THE WEEK IN VC's "New funds this week").
- `spotlights/<YYYY-MM-DD>-<company-slug>.json` + `spotlight-log.csv`: STARTUP SPOTLIGHT data files and their log (12-month repeat rule). Samples log to `out/spotlight-log.sample.csv`.
- `tech-pulse/<YYYY-MM-DD>-<topic-slug>.json` + `tech-pulse-log.csv`: TECH PULSE data files and their log (30-day repeat rule per topic slug). Samples log to `out/tech-pulse-log.sample.csv`.
- `fx/<rate-date>.json`: official FX rates (base USD) for a WEEK IN VC week, rate date = last business day of the week.
- `week-in-vc/<monday>.json`: optional weekly note (analysis, `sectorWatch`).
- `events/<YYYY-MM-DD>-radar.json`: one EVENT RADAR data file per post; `sample-radar.json` is fictional.
- `samples/week-in-vc/`: fictional funding log, fund log, FX file and note for the WEEK IN VC sample (`npm run week:build -- 2026-11-30 --sample`); the funding log also backs the spotlight samples' funding-alert link.
