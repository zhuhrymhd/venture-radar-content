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

- **vc-movement/** (VC MOVEMENT): `data/funds/*.json` → `content/<post-id>.json` + `caption.txt`.
  - `schema.ts`: data schema, size types, sourced people / LPs (`validateFundData`, `fundSlug`)
  - `build.ts`: slide sequence, size-type label and highlight, fact rows (`buildFund`)
  - `caption.ts`: size-type wording (never "raised" for a target), caption, hashtags
  - `log.ts`: fund log row (also read by week-in-vc for "New funds this week")
  - CLI: `scripts/fund.mts` (`npm run fund:build` / `fund:post`)

- **startup-spotlight/** (STARTUP SPOTLIGHT): `data/spotlights/*.json` → `content/<post-id>.json` + `caption.txt`.
  - `schema.ts`: data schema, hook (≤ 30 days), attribution of company-only claims, independent source, disclosure (`validateSpotlightData`)
  - `build.ts`: slide sequence (max 7), fact rows, optional BigNumber, Founders slide (only with sourced backgrounds), superlatives copy guard (`buildSpotlight`)
  - `caption.ts`: profile caption (50–120 words), hashtags
  - `log.ts`: spotlight log row, funding-alert link check
  - CLI: `scripts/spotlight.mts` (`npm run spotlight:build` / `spotlight:post`)

- **tech-pulse/** (TECH PULSE): `data/tech-pulse/*.json` → `content/<post-id>.json` + `caption.txt`.
  - `schema.ts`: data schema, structured key stats (primary sources only), free-text numbers rejected, regulation status and its wording (`validateTechPulseData`)
  - `build.ts`: 6 slides incl. the LightStatGrid "Key numbers" slide, default hero highlight, stat tags (`buildTechPulse`)
  - `caption.ts`: caption (50–100 words; status line, key figures from keyStats), hashtags
  - `log.ts`: tech pulse log row
  - CLI: `scripts/pulse.mts` (`npm run pulse:build` / `pulse:post`)
- **market-signal/** (MARKET SIGNAL): `data/market-signal/*.json` + the funding log → `content/<post-id>.json` + `caption.txt`.
  - `schema.ts`: theme, reproducible filter, window, optional external stat, copy (placeholders only), analysis (`validateMarketSignalData`)
  - `build.ts`: `computeSignal` (≥ 8 matching rounds, previous period, comparison rules: none / counts / %, share, FX total, examples), direction-wording, comparison-placeholder and hero-coverage checks, `signalAnalysisFacts`, 6 slides, caption (`buildMarketSignal`)
  - CLI: `scripts/signal.mts` (`npm run signal:build` / `signal:post`)
- **investor-watch/** (INVESTOR WATCH): period (+ focus, optional note) + the funding and fund logs → `content/<post-id>.json` + `caption.txt`.
  - `schema.ts`: `parsePeriod`, `parseFocus`, note schema
  - `build.ts`: `computeWatch` (≥ 10 rounds, investor activity via aliases, tie-aware ranking, mix, funds), `watchAnalysisFacts`, led vs joined wording check, 4–6 slides, caption (`buildInvestorWatch`)
  - CLI: `scripts/investors.mts` (`npm run investors:build` / `investors:post`); shared CLI inputs in `scripts/lib/analysisInputs.mts`

Shared pieces live outside the formats, in `src/lib/`: `text.ts`, `wording.ts` (region / country / sector wording), `caption.ts` (caption assembly + word range, default 50–100), `hashtags.ts` (curated picker), `dataFile.ts` (field helpers, source schema, file names, slugs, shared rules, `validateStoryFile`), `story.ts` (post id, copy guards, chips, Analysis slide, post assembly), `sourceLine.ts`, `csvLog.ts` (CSV post log, duplicate window), `fundingLog.ts` / `dealLog.ts` / `fundLog.ts` / `spotlightLog.ts` / `techPulseLog.ts` (logs + duplicate checks), `copyGuard.ts` (banned words, extra word lists), `placeholders.ts` (incl. the free-number guard), `stats.ts` (structured stats + `formatStat`), `coverage.ts` (coverage disclaimer and start), `investors.ts` (aliases, led vs participated, variant report), `roundFilter.ts` (reproducible log filter), `marketSignalLog.ts` / `investorWatchLog.ts`; vocabularies in `src/config/`.

Note: "format" here means editorial format. Canvas sizes (carousel, reel) live in `tokens.canvas`.
