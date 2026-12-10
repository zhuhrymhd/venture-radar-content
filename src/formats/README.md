# formats/

Editorial formats. A format turns one structured data file into a carousel post JSON (slides = templates + props) and an Instagram caption. Agents fill in data; they never assemble slides by hand.

- **funding-alert/** (FUNDING ALERT): `data/funding/*.json` → `content/<post-id>.json` + `caption.txt`.
  - `schema.ts`: data schema + file-name rules (`validateFundingData`)
  - `build.ts`: slide sequence (`buildFundingAlert`)
  - `caption.ts`: caption + 50–100 word rule
  - `hashtags.ts`: curated hashtag selection
  - CLI: `scripts/funding.mts` (`npm run funding:build` / `funding:post`)
- **week-in-vc/** (THE WEEK IN VC): `data/funding-log.csv` + `data/fx/` → weekly recap. CLI `scripts/week.mts`.
- **event-radar/** (EVENT RADAR): `data/events/*.json` → event list carousel. CLI `scripts/events.mts`.
- **deal-watch/** (DEAL WATCH): `data/deals/*.json` → `content/<post-id>.json` + `caption.txt`.
  - `schema.ts`: data schema per deal type (`validateDealData`, `partiesOf`)
  - `build.ts`: slide sequence, figure-type label, fact rows (`buildDeal`)
  - `caption.ts`: status-aware fact sentence, caption, hashtags
  - `log.ts`: deal log row
  - CLI: `scripts/deal.mts` (`npm run deal:build` / `deal:post`)

Shared pieces live outside the formats, in `src/lib/`: `text.ts`, `caption.ts` (caption assembly + 50–100 word rule), `hashtags.ts` (curated picker), `dataFile.ts` (field helpers, source schema, file names, slugs), `sourceLine.ts`, `csvLog.ts` (CSV post log), `fundingLog.ts` / `dealLog.ts` (logs + duplicate checks), `copyGuard.ts` (banned words), `placeholders.ts`; vocabularies in `src/config/`.

Note: "format" here means editorial format. Canvas sizes (carousel, reel) live in `tokens.canvas`.
