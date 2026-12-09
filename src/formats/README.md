# formats/

Editorial formats. A format turns one structured data file into a carousel post JSON (slides = templates + props) and an Instagram caption. Agents fill in data; they never assemble slides by hand.

- **funding-alert/** (FUNDING ALERT): `data/funding/*.json` → `content/<post-id>.json` + `caption.txt`.
  - `schema.ts`: data schema + file-name rules (`validateFundingData`)
  - `build.ts`: slide sequence (`buildFundingAlert`)
  - `caption.ts`: caption + 50–100 word rule
  - `hashtags.ts`: curated hashtag selection
  - CLI: `scripts/funding.mts` (`npm run funding:build` / `funding:post`)
- Planned: **WEEK IN VC** (reads `data/funding-log.csv`), **EVENT RADAR**.

Shared pieces live outside the format: `src/lib/copyGuard.ts` (banned words), `src/lib/fundingLog.ts` (log + duplicate check), vocabularies in `src/config/`.

Note: "format" here means editorial format. Canvas sizes (carousel, reel) live in `tokens.canvas`.
