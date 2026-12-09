# data/

Structured editorial input and logs. Committed.

- `funding/<YYYY-MM-DD>-<company-slug>.json`: one FUNDING ALERT data file per round (see AGENTS.md → "FUNDING ALERT format"). `sample-*.json` files are fictional samples (`"sample": true`).
- `funding-log.csv`: one row per **published** funding alert, appended by `npm run funding:post` after a successful render. Used for the 90-day duplicate check and, later, THE WEEK IN VC. Don't edit rows by hand; samples never go here (they log to `out/funding-log.sample.csv`).
