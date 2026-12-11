# AGENTS.md

Instructions for AI agents (and humans) working in this repo. Read this before you change anything.

> **Don't change brand tokens (`src/brand/tokens.ts`) or the rules in this file unless you are explicitly asked to.**

---

## 1. What this channel is

**Tech & Venture Radar** is an Instagram channel run by Roads2Rome. It is an **independent editorial news and intelligence channel** covering global startup, VC and tech investment news for **founders, tech companies and VCs** in **Europe, North America and the Middle East**.

It is **not** an ad channel for Roads2Rome or VentureFit Lens. They appear only occasionally, as expert insight, and are clearly labelled as such.

This repo produces the channel's motion content with Remotion.
- **Phase 1 (now):** video carousels, 4:5, 1080×1350 @ 30fps.
- **Later:** reels (9:16, 1080×1920) and static posts. Sizes are already defined in `tokens.canvas`, but don't build them until asked.

---

## 2. Editorial rules

- **Concise, factual, international English.** Most important information first.
- **No hype words** ("revolutionary", "game-changing", "unbelievable", etc.) unless they are in a quote and attributed.
- **Separate confirmed facts from analysis or opinion.** Label analysis as analysis.
- **Never publish rumours.** If it isn't confirmed by a credible source, it doesn't go in.
- **Funding posts must have:**
  - verified amount **and** currency,
  - round stage,
  - investors (only if confirmed),
  - announcement date,
  - a source URL.
- **Every content JSON must include a `sources` array** with at least one URL.
- **Never type totals, percentages or rankings by hand; compute them from the data.** Use `{{total}}` / `{{count}}` placeholders and let the code sort rankings. Mixed currencies need an explicit `fx` object (base, rates, rate date, source), and the total is shown as "approx." in the base currency.

---

## 3. Visual rules

- **Style reference:** McKinsey's Instagram carousels.
  - Dark hero slides have a **video background**.
  - **Big serif headline** (Source Serif 4) with **one key phrase in turquoise**.
  - **Short sans-serif body** (Inter).
  - A **solid turquoise highlight block** behind one key phrase.
  - A **small logo top-left on the first and last slide only**.
- **One idea per slide.** Little text. Clean, generous white space.
- **No** stock photos, **no** AI-generated imagery, **no** cluttered infographics.
- **Dark slides** use the shared background loop (`public/backgrounds/bg-loop.mp4`). **Data slides** are white.
- All colours, fonts, sizes and spacing come from `src/brand/tokens.ts`. Never hard-code brand values.
- Keep all text inside the safe zones: **64px from every edge** on carousels (reels later: 250px top and bottom).

---

## 4. How the pipeline works

_This section will be filled in as each step is built._

```
data/funding/<file>.json ─ funding-alert ─┐
data/funding-log.csv + data/fund-log.csv + data/fx/ ─ week-in-vc ─┤
data/deals/<file>.json ─ deal-watch ──────┤
data/funds/<file>.json ─ vc-movement ─────┼→ content/<post-id>.json + caption → render → out/<post-id>/
data/spotlights/<file>.json ─ startup-spotlight ─┤
data/tech-pulse/<file>.json ─ tech-pulse ─┤
data/market-signal/<file>.json + data/funding-log.csv + data/fx/ ─ market-signal ─┤
data/funding-log.csv + data/fund-log.csv + data/investor-aliases.json ─ investor-watch ─┤
data/events/<file>.json ─ event-radar ────┘            ↓ templates (src/templates) ← components (src/components)
                                                                                   ← background loop (public/backgrounds)
funding-alert renders add a row to data/funding-log.csv, which feeds week-in-vc.
deal-watch renders add a row to data/deal-log.csv (separate log).
vc-movement renders add a row to data/fund-log.csv, which feeds week-in-vc's "New funds this week" slide.
startup-spotlight renders add a row to data/spotlight-log.csv (12-month repeat rule); a spotlight can link the funding alert it builds on (checked against data/funding-log.csv).
tech-pulse renders add a row to data/tech-pulse-log.csv (30-day repeat rule per topic slug).
market-signal renders add a row to data/market-signal-log.csv (30-day repeat rule per theme slug).
investor-watch renders add a row to data/investor-watch-log.csv (one post per period + focus).
```

| Step | Folder | Status |
|---|---|---|
| 1 | Structure, config, docs | ✅ done |
| 2 | `src/background/`: procedural background engine → `bg-loop-4x5.mp4`, `bg-loop-9x16.mp4`; local fonts | ✅ done |
| 3 | `src/components/`: text blocks, highlight, logo, data blocks; motion in `src/lib/motion.ts` | ✅ done |
| 4 | `src/templates/` (6 slide templates), `src/carousel/` (post JSON model, zod validation, compositions), `npm run render:post` | ✅ done |
| 5 | `src/formats/funding-alert/`: data file → carousel + caption, copy guard, funding log + duplicate check (`npm run funding:build` / `funding:post`) | ✅ done |
| 6 | `.claude/skills/`: `funding-alert` (end-to-end workflow), `verify-sources` (shared verification rules) | ✅ done |
| 7 | `src/formats/week-in-vc/`, `src/formats/event-radar/`, `LightEventList` template, skills `week-in-vc` + `event-radar` (`npm run week:*` / `events:*`) | ✅ done |
| 8 | `src/formats/deal-watch/`: acquisitions, mergers, IPOs, SPAC listings, secondary sales → carousel + caption, deal log + 180-day duplicate check, skill `deal-watch` (`npm run deal:build` / `deal:post`); shared single-story modules in `src/lib/` | ✅ done |
| 9 | `src/formats/vc-movement/`: new VC funds, fund closes, new CVC arms, institutional / sovereign tech commitments → carousel + caption, fund log + 180-day duplicate check, skill `vc-movement` (`npm run fund:build` / `fund:post`); `LightFundList` template + "New funds this week" slide in THE WEEK IN VC | ✅ done |

| 10 | `src/formats/startup-spotlight/`: profile of one technology company with a recent, sourced hook → carousel + caption (50–120 words), company claims attributed, superlatives guard, disclosure line, spotlight log + 12-month repeat rule, skill `startup-spotlight` (`npm run spotlight:build` / `spotlight:post`); LightFacts without a BigNumber (rows under the label), optional Founders slide, Outro disclosure | ✅ done |
| 11 | `src/formats/tech-pulse/`: one technology development (regulation, policy, standard, platform / cost / capability shift, market structure) with its investment implications → carousel (6 slides) + caption (50–100 words); numbers only from structured `keyStats` (free-text numbers rejected, stats cite the primary source), regulation status wording, tech pulse log + 30-day repeat rule, skill `tech-pulse` (`npm run pulse:build` / `pulse:post`); new reusable `LightStatGrid` template (`StatGrid` component, `lib/stats.ts` formatter) | ✅ done |
| 12 | `src/formats/market-signal/` + `src/formats/investor-watch/`: the two formats built from our own logs. MARKET SIGNAL = one investment theme (reproducible log filter, ≥ 8 matching rounds, comparison with the previous period (none below 3 previous rounds, "9 vs 3" counts below 10, % from 10), share, FX total, example rounds, optional external stat) → 6 slides; INVESTOR WATCH = who is deploying capital (most active investors by rounds, led vs participated, sector / region mix, new funds; ≥ 10 rounds) → 4–6 slides. Shared data prep: funding-log `investors` + `one_liner` columns (`npm run log:backfill`), investor aliases (`data/investor-aliases.json`, variant report), coverage disclaimer + coverage-start guard (`lib/coverage.ts`); LightRanking count rankings; skills `market-signal`, `investor-watch` (`npm run signal:*` / `investors:*`) | ✅ done |

**Phase 1 (steps 1–12) is done: all 9 formats from the brief are built** (FUNDING ALERT, THE WEEK IN VC, DEAL WATCH, VC MOVEMENT, STARTUP SPOTLIGHT, TECH PULSE, MARKET SIGNAL, INVESTOR WATCH, EVENT RADAR). Phase 2 = reels and static posts (not in scope yet).

**Shared modules** (`src/lib/`, used by funding alert, deal watch, vc movement, startup spotlight, tech pulse, market signal and investor watch; new formats reuse them instead of copying): `text.ts` (word/sentence count, `listJoin`, `listWithOthers`), `wording.ts` (region, country and sector wording in running text), `caption.ts` (caption assembly with a word range (default 50–100), facts / "Why it matters:" / "Our read:" paragraphs, optional disclosure line, sources line), `hashtags.ts` (curated picker), `dataFile.ts` (zod field helpers incl. `hq`, `oneLiner`, `sourced`; official/media source schema; file-name and sample rules; slugs; shared copy, source-index and "reportedly" rules; `validateStoryFile`), `story.ts` (post id, copy placeholders + typed-figure and copy guards, chips, name lists, Analysis slide, post assembly), `sourceLine.ts` (data-slide source line, primary source), `csvLog.ts` (CSV post log: read, upsert, `markPublished`, shared duplicate window), `fundingLog.ts` / `dealLog.ts` / `fundLog.ts` / `spotlightLog.ts` / `techPulseLog.ts` (logs + duplicate rules), `copyGuard.ts` (hype words; formats can pass extra word lists, e.g. the spotlight superlatives), `placeholders.ts` (`{{placeholders}}` incl. `{{stat1}}`; typed-figure guard; the stricter `assertNoFreeNumbers` / `hasNoFreeNumbers` for formats whose numbers all come from structured stats), `stats.ts` (structured stats: kinds, validation, `formatStat`; used by `LightStatGrid`, TECH PULSE and MARKET SIGNAL), `coverage.ts` (the "among rounds covered by Tech & Venture Radar" source lines, `assertCoverageNotes`, coverage start + `assertCovered`), `investors.ts` (alias file, `canonicalInvestor`, `investorActivity` with led vs participated, `variantCandidates`), `roundFilter.ts` (reproducible filter on log rows: sectors, regions, stages, oneLiner keywords; `describeFilter`), `marketSignalLog.ts` / `investorWatchLog.ts` (logs + duplicate rules).

### Background loop (dark slides)

- **What it is:** a 30-second seamless loop of a deep-navy space. One bright, glowing hero cluster of turquoise/cyan nodes and lines sits on the lower-right edge, with bloom, a soft navy haze and two faint light beams. A sparse network of longer, dimmer lines fills the rest, with depth (sharp nodes and blurred bokeh). The top-left stays darkest, where headlines go.
- **Source:** `src/background/NetworkBackground.tsx` (Canvas 2D, seeded, every motion a periodic function of the loop phase, so it loops without a jump).
- **Rendered assets (committed):** `public/backgrounds/bg-loop-4x5.mp4` (carousel) and `bg-loop-9x16.mp4` (reel, for later).
- **Agents reuse the MP4. Do not re-render it per post.** In templates, use `<BackgroundLoop>` (`src/background/BackgroundLoop.tsx`) and vary only:
  - `seed` (e.g. post slug + slide index), which derives the defaults below,
  - `startOffsetSeconds`: where in the loop the slide starts,
  - `zoom` (1.0–1.1) and `pan` (small x/y shift, clamped so edges never show),
  - `overlay`: dark gradient on the text side (default `left`, strength 0.55).
- **Re-render only** when the engine or its defaults change, and only when asked: `npm run render:backgrounds` (about 1 minute for both). Then review `Background-TextTest-4x5` in Studio and commit the new MP4s.
- **Preview compositions** (Studio → Background): `Background-4x5`, `Background-9x16`, `Background-TextTest-4x5`.

### Components (`src/components/`)

All components are typed, read colours/fonts/sizes only from `tokens.ts` (via `theme.ts` and `sizes.ts`), and share three props:
- `theme`: `"dark"` (on the video background) or `"light"` (white data slides),
- `delay`: entrance delay in frames,
- `static`: `true` renders the final state with no animation (for static posts).

| Component | Use |
|---|---|
| `Label` | Uppercase kicker with the format name: `<Label text="Funding alert" />`. |
| `Headline` | Big serif headline, auto-fit, up to 4 lines: `<Headline text="Northwind AI raises [[€25M]]" highlight="Series A" />`. |
| `Body` | Short Inter paragraph, up to 3 lines: `<Body text="…" />`. |
| `HighlightBlock` | Phrase on a solid turquoise block. `size="subhead"` (default, 44px serif semibold) or `"headline"`. Standalone, or via `Headline`'s `highlight` prop (`highlightSize`). |
| `Logo` | Channel wordmark, **top-left on the first and last slide only**. Text placeholder; set `LOGO_FILES` in `Logo.tsx` to switch to an image in `public/logo/`. |
| `SourceLine` | `<SourceLine text="Company announcement, 9 Dec 2026" />`. **Required on every data slide.** |
| `SwipeHint` | "Swipe →" at the bottom-right of slide 1. |
| `BigNumber` | Hero figure from structured money: `<BigNumber money={{ amount: 25_000_000, currency: "EUR" }} label="Series A" countUp />` → "€25M". With no disclosed figure: `text="Undisclosed"` (digits are rejected). |
| `FactRows` | 2–5 label/value rows with dividers: `rows={[{ label: "Lead investor", value: "…" }]}`. |
| `RankList` | Up to 5 numbered rows: `items={[{ company, money, descriptor }]}`, sorted by amount; or a count ranking `items={[{ company, count, countUnit: "rounds", descriptor }]}` ("3 rounds"), sorted by count (equal counts keep the given order). |
| `FundList` | Up to 5 fund rows, same layout as RankList but not numbered or sorted: `items={[{ firm, fund, sizeType, money? }]}` (no money → "Undisclosed"). |
| `StatGrid` | 2–4 stat tiles (2 → one row; 3 → first full width, two below; 4 → 2×2): big number formatted from `{ value, kind, currency?, unit? }` by `lib/stats.ts` (12%, €4.2B, 3.5×, 18 months, 1,200; money via the money formatter), label (max 2 lines), small "as of · source" tag (max 2 lines), thin divider on top. All figures share one size (the largest that fits every tile); a label or tag that can't fit throws, naming the text. |
| `Chip` / `ChipRow` | Small pill for sector or region: `<ChipRow items={["AI", "Europe"]} />`. |
| `EventList` | 1–4 event rows: date block (same month "14–16" over "JAN"; across months "29 DEC –" over "2 JAN", never "29–2 / DEC–JAN"), name (max 2 lines), city + country, audience chip: `items={[{ name, startDate, endDate, city, country, audience }]}`. |
| `SampleTag` | "SAMPLE · FICTIONAL DATA" pill, top-right inside the safe zone (below the logo on the first and last slide). **Only for samples**: `SlideRenderer` adds it to every slide of a post whose id starts with `sample-`; real posts never show it. |
| `SafeArea` | Wraps slide content in the safe zone (64px on carousels) and fails the render if content overflows it. |

**Accent markup.** In `Headline` (and `Body`), text inside `[[double brackets]]` is the key phrase: turquoise on dark, navy on light. Turquoise text on white fails contrast, so light slides use navy for accent text. Use one accent phrase per headline. Unbalanced brackets throw.

**Money.** Never write amounts as free text. Pass `{ amount, currency }` (full amount in major units, ISO code). `lib/money.ts` formats it consistently: €25M, $1.2B, AED 50M, £800K.

**Totals and rankings** (`lib/totals.ts`). `computeTotal(items, fx?)` sums same-currency amounts exactly (€34.5M). With mixed currencies it **requires** `fx = { base, rates, rateDate, source }` (`rates[CODE]` = value of 1 CODE in the base currency) and returns "approx. USD 1.27B". Without fx it throws, so the total can't be shown. `RankList` sorts by amount itself (mixed currencies need `fx`, too). `assertNoTypedFigures` rejects hand-typed amounts/percentages where a computed value is required.

**Overflow rule.** Text components measure themselves with the real fonts. `Headline` shrinks from 110px to 88px to fit 4 lines, and `Body` from 42px to 38px to fit 3 lines. Labels, sources, fact values and rank rows have fixed sizes and line limits. If text can't fit at the minimum size, the render **fails with an error naming the text**. Shorten the text; never work around the limit.
`SafeArea` adds a slide-level check: fixed gaps never shrink, and if the stacked content runs past the bottom of the safe zone the render fails with `SlideOverflowError` (overflow in px + the start of the slide's text) instead of squeezing.

**Motion.** Fade + 20px rise, ease-out, lines and rows staggered by 4 frames. Highlight blocks wipe in left to right, then show their text. Entrances finish within about 1.2–1.4s, then hold. All timing lives in `src/lib/motion.ts`.

**Showcases** (Studio → Components): `Components-Dark-4x5`, `Components-Light-4x5`, `Components-Light-Ranking-4x5`. **Tests:** `npm test` renders `Test-HeadlineFit` (auto-fit, accent, money, totals/fx, ranking, placeholders, carousel validation), checks that `Test-HeadlineOverflow` and `Test-StatGridOverflow` (a tile label within the schema limit that can't fit its tile) fail as expected, then runs `tests/*.test.mts` (funding alert: caption, copy guard, duplicates, reportedly rule, conditional slides, hashtags, log status; week in vc: <3 rounds, missing FX, mixed-currency ranking, computed figures; event radar: 6-week window, officialUrl, duplicates, pagination, caption; deal watch: undisclosed value, figure-type labels, status wording, cross-border regions, 180-day duplicate rule, reportedly rule, deal log; vc movement: caption and headline / statement wording per size type ("raised" never for a target), BigNumber label per size type, undisclosed size, duplicate rule with and without isUpdate, people / LPs only when sourced, fund log, log:published routing, Week in VC funds slide only with fund rows; startup spotlight: missing / stale hook fails, unattributed superlatives fail, company-only claims attributed, independent source required, disclosure line when relationship = true (paid placements fail), LightFacts without a BigNumber, Founders slide only with sourced backgrounds (team size there, else on the facts slide), 12-month duplicate rule, caption 50–120 words, funding-alert link, spotlight log; tech pulse: free-text numbers rejected, stat formatting per kind, 2–4 stats, at least one primary source (stats cite a primary source), regulation status wording, 30-day duplicate rule, LightStatGrid limits, implications length, caption 50–100 words with numbers only from keyStats, tech pulse log + log:published routing; market signal / investor watch (`tests/analysis-formats.test.mts`): minimum evidence (8 rounds / 10 rounds), comparison with the previous period (no comparison below 3, counts "9 vs 3" below 10, % from 10; `versus` stat kind), hero coverage wording, analysis facts + led vs joined wording, "the top N investors" on the mix slide, fixture consistency with the sample data files, alias normalisation and the variant report, led vs participated, coverage disclaimer on slides and caption + coverage-start guard, FX rules for totals, direction wording, free-text numbers, duplicate rules, LightRanking count items, backfill, log:published routing).

### Templates (`src/templates/`)

Each template is a full 1080×1350 slide built only from components. Props are zod schemas in `schemas.ts` (strict: unknown fields are rejected, so a template can't grow extra elements). Templates also get a `SlideContext` (post id, slide index, background seed, post sources).

| Template | Background | Contents (props) |
|---|---|---|
| `DarkHero` | video | Slide 1 only. Logo, `label`, `headline` (`[[accent]]`), optional `highlight`, SwipeHint. Nothing else. |
| `DarkStatement` | video | `headline` + optional `highlight` (phrase on a block, subhead size; the news formats always set one) + short `body` (max 3 lines). No logo. |
| `LightFacts` | white | `label`, optional `chips` (≤3), optional big number: `money` (BigNumber) **or** `figureText: "Undisclosed"` (deals with no disclosed value; the only allowed text) + `moneyLabel`; with neither (a spotlight with no stated total raised, or the spotlight Founders slide) the slide has no big number, the rows start right under the label / chips, and `moneyLabel` is rejected, `facts` (2–7 rows; fund posts use up to 7, other formats up to 5), optional `body`, `source`. Label + chips sit at the top; the BigNumber + rows (+ body) block is centred vertically in the space above the source line, which stays pinned at the bottom (a full slide lays out as before). |
| `LightRanking` | white | `label`, `headline` (use `{{total}}` / `{{count}}`), `items` (1–5, sorted in code): all by amount (`money`) or all by count (`count` + `countUnit`: `rounds`, `deals`, `funds`; INVESTOR WATCH), optional `fx` (amounts only), `source`. The FX source is appended to the source line. `{{total}}` and `fx` are rejected for count rankings. |
| `LightText` | white | `label`, `kind` (`"context"` or `"analysis"`), `headline`, `body` (block centred vertically), `source` (pinned at the bottom). `kind: "analysis"` requires a label starting with "Analysis". |
| `Outro` | video | Last slide only. Logo, tagline (default from `src/config/channel.ts`), "Follow @handle" (only when `channel.handle` is set in `channel.ts`; it is `null` until the account exists, and the line is hidden), and the post's source names. Optional `tagline` override; optional `sourcesSummary` (≤ 120 chars) replaces the list of source names when it would be too long (full list stays in the post JSON); optional `disclosure` (≤ 140 chars) adds a "Disclosure: …" line above the sources (STARTUP SPOTLIGHT relationships). Roads2Rome / VentureFit Lens mentions are rejected in the tagline; they may appear only in a disclosure. |
| `LightEventList` | white | `label`, `events` (1–4: name, startDate, endDate, city, country, audience chip text), `source`. |
| `LightFundList` | white | `label`, `headline`, `funds` (1–5: firm, fund, sizeType label, optional `money`), `source`. Rows keep the given order (never ranked) and there is no total. |
| `LightStatGrid` | white | `label`, optional `headline` (max 2 lines), `stats` (2–4 tiles: `value` (number), `kind` (`percent`, `money`, `count`, `multiple`, `duration`; `versus` ("9 vs 3", computed comparisons only, needs `versus`: the count compared against)), `currency` (money only), `unit` (duration only: hours, days, weeks, months, years), `label` (≤ 60 chars, reads after the number), `tag` (≤ 48 chars, "2025 · Eurostat")), `source`. Numbers are never typed: they are formatted from the structured stat. The label + headline + grid block is centred vertically; the source line stays pinned at the bottom. Reusable (TECH PULSE now, MARKET SIGNAL later). |

Dark slides seed their `BackgroundLoop` from `<post id>:<slide index>`, so each starts at a different point in the loop.

### Carousel posts (`src/carousel/`, `content/`)

One JSON file in `content/` = one post:

```json
{
  "id": "2026-12-10-funding-alert-northwind",
  "date": "2026-12-10",
  "format": "funding-alert",
  "caption": "…",
  "sources": [{ "name": "Northwind AI press release", "url": "https://…", "date": "2026-12-09" }],
  "slides": [
    { "template": "DarkHero", "props": { "label": "Funding alert", "headline": "… [[€25M]] …", "highlight": "Series A" } },
    { "template": "Outro", "props": {} }
  ]
}
```

Each slide can set `durationSeconds` (3–15, default 6: entrance ~1.4s, then hold). `caption` is a placeholder for now.

**Validation** (`validatePost` in `schema.ts`, zod) runs before anything renders and lists every problem with its path:
- `id` is a lowercase slug; `date` and source dates are `YYYY-MM-DD`.
- 2–10 slides; the first is `DarkHero`, the last is `Outro`, and neither appears anywhere else.
- Every `Light*` data slide has a `source` (its SourceLine).
- `sources` has at least one entry, each with `name`, an http(s) `url` and `date`.
- Template props match their schema exactly (no missing or extra fields).
- Analysis slides are labelled "Analysis". Totals and rankings follow the rule above (typed figures in a LightRanking headline are rejected).

**Render:** `npm run render:post -- content/<file>.json` → `out/<post-id>/`:
- `slide-01.mp4` … `slide-NN.mp4`: H.264 (High), yuv420p, 1080×1350 @30fps, silent, CRF 18 (`--crf=N` to change),
- `cover.png`: final frame of slide 1,
- `contact-sheet.png`: final frames of all slides, for quick review.

About 1 minute for a 5-slide post. **Studio** (→ Carousel): `Slide` (one slide; props `{ post, index }`), `Post-Preview` (all slides in sequence), `ContactSheet`. They default to `content/sample-funding-alert-northwind-ai.json`.

### FUNDING ALERT format (`src/formats/funding-alert/`)

**Agents never assemble slides for this format.** Fill in one data file; the format builds the carousel JSON and the Instagram caption.

**Workflow**
1. Write `data/funding/<YYYY-MM-DD>-<company-slug>.json` (date = post date; slug = company name, e.g. `northwind-ai`).
2. `npm run funding:build -- data/funding/<file>.json`: validates the data, runs the duplicate check, writes `content/<post-id>.json` (post id `<date>-funding-alert-<slug>`) and `out/<post-id>/caption.txt`. No render. Review the caption here.
3. `npm run funding:post -- data/funding/<file>.json`: build + render + caption. Output in `out/<post-id>/`: `slide-NN.mp4`, `cover.png`, `contact-sheet.png`, `caption.txt`.
4. Only after a successful render, a row goes into `data/funding-log.csv` with `status: rendered` (commit it with the data file and content JSON). Re-rendering the same post replaces its row (a `published` status and date are kept).
5. After the post is live on Instagram, a human (or an agent asked to) runs `npm run log:published -- <post-id>` (works for deal, fund, spotlight, tech pulse, market signal and investor watch posts too: it picks the matching log from the post id) (`--date=YYYY-MM-DD`, default today) to set `status: published` and `published_date`.

Samples (`data/funding/sample-<slug>.json` with `"sample": true`) use fictional data and log to `out/funding-log.sample.csv`, never the real log.

**Data fields** (zod, `schema.ts`; unknown fields are rejected)

| Field | Rules |
|---|---|
| `company.name`, `website`, `hq { city, country }` | required; the file slug must match the name |
| `company.oneLiner` | ≤ 15 words, starts lowercase, no final period: it completes "<Company> …" (e.g. "automates customs paperwork for freight forwarders") |
| `round.amount`, `currency` | number in major units + ISO code (e.g. `25000000`, `"EUR"`) |
| `round.stage` | `pre-seed`, `seed`, `series-a` … `series-f`, `growth`, `debt`, `grant`, `undisclosed-stage` |
| `round.status` | `confirmed` (default) or `reported` (see sources) |
| `round.announcedDate` | `YYYY-MM-DD`, not after the post date |
| `round.leadInvestors`, `otherInvestors` | confirmed names only (may be empty) |
| `tags.sector` | 1–3 from `src/config/sectors.ts` |
| `tags.region` | `europe`, `north-america`, `middle-east`, `other` |
| `context.useOfFunds` | optional, full sentence(s), facts slide body + caption |
| `context.whyItMatters` | 1–2 factual sentences, statement slide body + caption |
| `context.whyItMattersSource` | **required**: index (0-based) into `sources` of the source backing whyItMatters. No source → move the sentence into `context.analysis` |
| `context.analysis { headline, body }` | optional opinion → "Analysis" slide + "Our read:" in the caption |
| `copy.headline` | one `[[accent]]`; write `{{amount}}` / `{{company}}`, never a typed amount |
| `copy.statement` + `copy.highlight` | optional, together: the DarkStatement slide (highlight ≤ 40 chars) |
| `sources[] { name, url, date, type }` | `type` is `official` (company/investor announcement) or `media`. Confirmed rounds need ≥ 1 official source. `reported` rounds may use media only, but the headline must say "reportedly" |
| `isUpdate` + `updateReason` | only to post a follow-up on a round already logged (see duplicates) |

**Slides built:** DarkHero (label "Funding alert", headline, highlight = stage label) → DarkStatement (only with `copy.statement`) → LightFacts (BigNumber; rows Company, Lead investor(s), Investors (max 3 names + "N more"), HQ, Announced/Reported; chips = sectors + region; body = useOfFunds; source line) → LightText "Analysis" (only with `context.analysis`) → Outro.

**Caption rules** (`caption.ts`), written to `caption.txt` and the post JSON:
- Line 1: the headline without `[[ ]]`.
- Main text, **50–100 words** (otherwise the build fails with the count): facts first (who raised how much in which round, led by whom, with whom; where the company is based and what it does; use of funds), then "Why it matters:", then "Our read:" (analysis, if any). Facts and analysis are never mixed.
- "Source:"/"Sources:" line with source names (Instagram captions can't link; URLs stay in the data file).
- 5–8 hashtags in CamelCase (`#StartupFunding`, `#SeriesA`, `#AI`), picked only from the curated lists in `src/config/funding.ts` and `src/config/sectors.ts` by stage, sector and region. The lists have no near-duplicates (`#AI`, not also `#ArtificialIntelligence`). Never add hashtags by hand.

**Copy guard** (`src/lib/copyGuard.ts`, shared by all formats). Banned hype words (`src/config/copy.ts`: revolutionary, game-changing, unbelievable, disrupt, groundbreaking, …, with their word forms) fail the build when found in the headline, statement, highlight, analysis or caption, **unless** the word is inside a quote with attribution (`"…," said Jane Doe`, `Jane Doe said: "…"`, `"…" — Jane Doe`). Typed figures in `copy.*` fail too.

**Duplicate rule** (`src/lib/fundingLog.ts`). Before building: same company (name compared without case or punctuation) + same stage, announced within **90 days** of a logged row → fail. Set `"isUpdate": true` with an `"updateReason"` for a genuine follow-up. Duplicates count rows of both statuses. The log columns are `date, announced_date, company, stage, amount, currency, lead_investors, investors, region, sectors, one_liner, source_url, source_name, post_id, status, published_date` (`investors` = all confirmed investors, leads first, "; "-separated, empty when none were confirmed; `one_liner` = the company's oneLiner, read by MARKET SIGNAL keyword filters; `status` = `rendered` | `published`; older logs without the later columns still read, and `npm run log:backfill` fills `investors` / `one_liner` from the data files).

**Caption investors.** The caption names the lead investor(s) plus at most 3 others, then "and others". The LightFacts slide shows at most 3 other investors + "+ N more"; the full list stays in the data file.

### THE WEEK IN VC format (`src/formats/week-in-vc/`)

A weekly recap built **only from `data/funding-log.csv` rows announced in one Monday–Sunday week** (already verified alerts, `rendered` or `published`), plus an optional "New funds this week" slide from **`data/fund-log.csv` rows announced in the same week** (already verified VC MOVEMENT posts). **Never new research.**

**Workflow**
1. `npm run week:build -- <monday>`: reads the week's rows, checks FX, writes `content/<monday>-week-in-vc.json` and `out/<post-id>/caption.txt`. The post date is the Monday after the week.
2. Review, then `npm run week:post -- <monday>`: build + render (slides, cover, contact sheet, caption). Week posts don't write to the funding log.

**Rules**
- **Fewer than 3 rounds → the build fails.** Skip the week; never pad it.
- **FX.** If the week has more than one currency, ranking and the total need `data/fx/<rate-date>.json` (otherwise the build fails): `{ base: "USD", rateDate, source: { name, url }, rates: { EUR: 1.0841, … } }`, `rates[CODE]` = value of 1 CODE in USD, official rates (ECB euro reference rates preferred) for the **last business day of the week**. The file's rate date must be inside the week and cover every currency. The build picks the latest FX file dated inside the week (or `--fx=<path>`). Slides show **original amounts**; USD is used only for ranking and the "approx. USD" total.
- **Optional weekly note** `data/week-in-vc/<monday>.json`: `analysis { headline, body }` (opinion → "Analysis" slide + "Our read:"; typed figures are rejected) and `sectorWatch: false` to drop the sector slide.
- All counts, totals, rankings and sector/region counts are computed in code.
- **New funds this week.** Shown only when the fund log has at least one row announced in the week (`--fund-log=<path>` to use another log). Rows are listed by announcement date with firm, fund, size and size type ("Undisclosed" when there is no figure); at most 2 slides of 5. Funds are never ranked or totalled, so no FX is needed; if a total is ever added, the same FX rules apply. The caption names the firms ("New funds from A and B (see slide)."), or only the count when the caption would pass 100 words.
- **Primary sector.** Each round counts once, under its **primary sector** = the first entry of `tags.sector` in its funding alert (log column `sectors`). The ranking rows, Sector watch, caption and hashtags all use it, with the one canonical label from `src/config/sectors.ts`, so every number on the Sector watch slide can be checked against the ranking (slide 2) and the caption. Rounds outside the top 5 are named in the caption ("Also tracked: …") with their primary sector and region. When writing a funding alert, list the most defining sector first.

**Slides built:** DarkHero (label "The Week in VC", headline "This week: [[N rounds]] totalling <total>" ("totalling", never "worth", which reads like a valuation), highlight = date range) → LightRanking (top 5 by USD, original amounts, descriptor stage · sector · region; FX source on the source line) → LightText "Sector watch" (counts by primary sector and region: "AI led with 2 of 6 rounds"; "By primary sector: AI 2; 4 other sectors with 1 round each. By region: …") → LightFundList "New funds this week" (only with fund-log rows that week; headline "[[N funds]] announced") → LightText "Analysis" (only with a note analysis) → Outro (sources summary).

**Caption:** headline line; facts (count, range, total, the 3 largest rounds, "Also tracked" rounds outside the top 5, the same primary-sector and region line as the slide, new funds if any, FX note), then "Our read:" if any; **50–100 words**; "Sources:" names the original alerts' and fund posts' sources (log `source_name`) and the FX source; 5–8 curated hashtags (core, `#NewFund` when there are funds, sectors, regions). Copy guard applies.

**Samples:** `npm run week:build -- 2026-11-30 --sample` reads `data/samples/week-in-vc/` (fictional funding log, fund log, FX file and note, all marked sample). Never the real logs.

### DEAL WATCH format (`src/formats/deal-watch/`)

Major acquisitions, mergers, IPOs, SPAC listings and secondary sales involving technology companies. **Each deal is its own post.** Same patterns as FUNDING ALERT: agents fill in one data file; the format builds the carousel JSON and the caption.

**Workflow**
1. Write `data/deals/<YYYY-MM-DD>-<slug>.json` (date = post date; slug = the **target's** name for acquisitions and mergers, the **company's** name for IPOs, SPACs and secondary sales).
2. `npm run deal:build -- data/deals/<file>.json`: validates, runs the duplicate check, writes `content/<post-id>.json` (post id `<date>-deal-watch-<slug>`) and `out/<post-id>/caption.txt`. No render.
3. `npm run deal:post -- data/deals/<file>.json`: build + render + caption. Only after a successful render, a row goes into `data/deal-log.csv` with `status: rendered` (re-rendering replaces the row and keeps a `published` status).
4. After the post is live, `npm run log:published -- <post-id>`.

Samples (`data/deals/sample-<slug>.json`, `"sample": true`, fictional) log to `out/deal-log.sample.csv`: `sample-lumen-ledger` (cross-border acquisition with value, statement + analysis), `sample-fjord-signal` (undisclosed, completed), `sample-corvid-pay` (IPO, listed).

**Data fields** (zod, `schema.ts`; unknown fields are rejected; vocabulary in `src/config/deals.ts`)

| Field | Rules |
|---|---|
| `dealType` | `acquisition`, `merger`, `ipo`, `spac`, `secondary-sale` |
| `parties` | acquisition / merger: `acquirer { name, hq }`, `target { name, hq, oneLiner }`. ipo / spac: `company { name, hq, oneLiner }`, `exchange`, `ticker` (optional until listed), spac: optional `spacName`. secondary-sale: `company`, `sellers[]`, `buyers[]` (confirmed names). Fields of other deal types are rejected. `oneLiner` follows the funding rule (≤ 15 words, lowercase, no final period) |
| `value` | `{ amount, currency, figure }` or `"undisclosed"`. `figure` says what the number measures: `dealValue` (price paid; acquisition, merger, secondary sale), `amountRaised` (IPO / SPAC proceeds), `valuation` (IPO, SPAC, secondary sale). Other combinations fail: never mix them up |
| `status` | `announced` (a freshly signed deal, even though approvals are still ahead), `pending-approval` (a later update: the deal is held up at an approval step), `completed` (not for IPOs), `listed` (IPO / SPAC only, needs `listingDate` + `ticker`), `withdrawn` |
| `announcedDate` | `YYYY-MM-DD`, not after the post date: when the deal was **first** announced (agreement signed, IPO announced). Later dates have their own fields |
| `completedDate { date, source }` | status `completed` only, and only if a source states the date: when the deal closed. Adds a "Completed" fact row next to "Announced" |
| `listingDate` | IPO / SPAC first trading day |
| `expectedClose { text, source }` | only if a source states it (e.g. "Q1 2027"); not for completed, listed or withdrawn deals |
| `startupExit` | `true` when the target / listing company is a startup or venture-backed private company: adds `#Exit`, `#VentureCapital` and the startup region tags. Default `false` (established or listed companies get neutral tags only) |
| `reported` | `true` when only media sources exist: the headline must say "reportedly". Otherwise ≥ 1 `official` source (company, acquirer, exchange or regulator filing) |
| `tags.sector` | 1–3 from `src/config/sectors.ts` |
| `tags.region` | 1–2 regions; a cross-border deal lists both (e.g. `["north-america", "europe"]`) |
| `context.rationale { text, source }` | optional: the companies' stated reason, attributed ("Acme said …"), with its source index |
| `context.whyItMatters` + `whyItMattersSource` | 1–2 factual sentences + the index of the source backing them (required) |
| `context.analysis { headline, body }` | optional opinion → "Analysis" slide + "Our read:" |
| `copy.headline` | one `[[accent]]`; placeholders `{{acquirer}}`, `{{target}}`, `{{company}}`, `{{value}}` (only those that exist for the deal type; `{{value}}` not when undisclosed); no typed figures |
| `copy.statement` + `copy.highlight` | optional, together, and only with `context.rationale` (statement slide body) |
| `sources[] { name, url, date, type }` | as funding alerts |
| `isUpdate` + `updateReason` | a follow-up on a logged deal, e.g. a status change (announced → completed) |

**Slides built:** DarkHero (label "Deal watch", headline, highlight = deal type · status, e.g. "Acquisition · Announced") → DarkStatement (only with `copy.statement`; body = stated rationale) → LightFacts (BigNumber = value with its figure-type label "Deal value" / "Raised in IPO" / "Raised in SPAC deal" / "Valuation", or **"Undisclosed"** with no number; rows by deal type: Acquirer, Target, Status, Announced, Completed (if stated) / Expected close · Exchange, Ticker, Status, Listing date / Announced · Seller(s), Buyer(s), Status, Announced, Completed (if stated); chips = sectors + every region; source line) → LightText "Analysis" (only with `context.analysis`) → Outro (tagline "Tech deals, IPOs and exits for founders, tech and VC").

**Caption** (`caption.ts`, same rules as funding alerts: 50–100 words, facts first, "Why it matters:", "Our read:", sources line, 5–8 curated hashtags). The first sentence states the status plainly: "has agreed to acquire" (announced), "… The deal is awaiting approval." (pending), "has completed the acquisition of" (completed), "has listed on <exchange> under the ticker <T>, raising <value> in its IPO" (listed), "has withdrawn from its planned acquisition of" (withdrawn); "has reportedly …" for reported deals; **"for an undisclosed amount"** when there is no value. Then expected close (if stated), where the companies are based and what the target / company does, the stated rationale. Hashtags (all from `src/config/deals.ts`, `sectors.ts` and the region tags): deal type (`#MergersAndAcquisitions`, `#IPO`, `#SPAC`, `#SecondarySale`) → for startup exits only `#Exit`, `#VentureCapital` → sectors → for startup exits only every region's startup tag (`#EuropeanStartups` …) → neutral fill (`#TechNews`, `#TechIndustry`, `#BusinessNews`, `#Dealmaking`). Copy guard applies.

**Deal log** (`src/lib/dealLog.ts`): `data/deal-log.csv`, separate from the funding log. Columns `date, announced_date, deal_type, parties, value, currency, figure_type, deal_status, regions, sectors, source_name, source_url, post_id, status, published_date` (`parties` = principal names in role order; `value` empty and `figure_type: undisclosed` when undisclosed; `deal_status` = the deal's status, `status` = the post's `rendered` | `published`).

**Duplicate rule:** same parties (any order, ignoring case and punctuation) + same deal type, announced within **180 days** of a logged row → fail, unless `"isUpdate": true` with an `"updateReason"` (a status change is a valid update).

### VC MOVEMENT format (`src/formats/vc-movement/`)

New VC funds, fund closes, new corporate VC arms and major institutional or sovereign commitments to technology investing. Funding rounds stay in FUNDING ALERT; M&A and exits stay in DEAL WATCH. **Each fund announcement is its own post.** Same patterns as FUNDING ALERT and DEAL WATCH: agents fill in one data file; the format builds the carousel JSON and the caption.

**Workflow**
1. Write `data/funds/<YYYY-MM-DD>-<slug>.json` (date = post date; slug = **firm name + fund name**, e.g. `alder-peak-ventures-fund-iii`; the fund name alone when it already starts with the firm name, e.g. `corvane-energy-ventures`).
2. `npm run fund:build -- data/funds/<file>.json`: validates, runs the duplicate check (and lists earlier posts on the same fund with another size type), writes `content/<post-id>.json` (post id `<date>-vc-movement-<slug>`) and `out/<post-id>/caption.txt`. No render.
3. `npm run fund:post -- data/funds/<file>.json`: build + render + caption. Only after a successful render, a row goes into `data/fund-log.csv` with `status: rendered` (re-rendering replaces the row and keeps a `published` status).
4. After the post is live, `npm run log:published -- <post-id>` (it picks the fund log from the post id).

Samples (`data/funds/sample-<slug>.json`, `"sample": true`, fictional) log to `out/fund-log.sample.csv`: `sample-alder-peak-ventures-fund-iii` (final close, close date, ticket size, partner, previous fund, statement), `sample-qamar-capital-fund-i` (first close, LPs, analysis), `sample-corvane-energy-ventures` (corporate VC commitment, statement).

**Data fields** (zod, `schema.ts`; unknown fields are rejected; vocabulary in `src/config/funds.ts`)

| Field | Rules |
|---|---|
| `firm { name, hq { city, country }, type, website? }` | `type`: `vc`, `cvc` (the corporate parent is the firm), `growth`, `pe`, `sovereign`, `family-office`, `accelerator` |
| `fund { name, size }` | `name` as the firm writes it ("Fund III"); `size` = `{ amount, currency }` or `"undisclosed"`. Never typed as text |
| `sizeType` | **required, explicit**: `target`, `first-close`, `final-close`, `hard-cap`, `commitment`. The most common mistake is mixing these up: a target is not money raised, a first close is not the fund size |
| `announcedDate` | `YYYY-MM-DD`, not after the post date: when this size type was announced |
| `closeDate { date, source }` | first or final close only, and only if a source states the date (may be before the announcement) |
| `focus.stages` | 1–3 of `pre-seed`, `seed`, `early-stage`, `growth`, `late-stage`, `multi-stage` (alone) |
| `focus.sectors` | 0–3 from `src/config/sectors.ts`, most defining first; empty = sector-agnostic |
| `focus.regions` | 1–3 of `europe`, `north-america`, `middle-east`, `other`, or `global` (alone), **only as stated by the firm**; empty `[]` when no source states a geography (fact row "Region focus: Not stated", no region in the caption or hashtags; never inferred from the firm's HQ) |
| `focus.ticketSize { min, max, currency, source }` | optional, only if stated |
| `people[] { name, role?, source }` | optional, key partners / GPs, only names stated in a source |
| `lps { names[], source }` | optional, limited partners confirmed in a source; never guessed |
| `previousFund { name, size, source }` | optional, only with a source |
| `reported` | `true` when only media sources exist: the headline must say "reportedly". Otherwise ≥ 1 `official` source (the firm, its LPs or a regulator filing) |
| `context.strategy { text, source }` | optional: the firm's stated strategy or a quote, attributed ("Jane Doe said …") |
| `context.whyItMatters` + `whyItMattersSource` | 1–2 factual sentences + the index of the source backing them (required) |
| `context.analysis { headline, body }` | optional opinion → "Analysis" slide + "Our read:" |
| `copy.headline` | one `[[accent]]`; placeholders `{{firm}}`, `{{fund}}`, `{{size}}` (not when undisclosed); no typed figures. **Wording matches the size type** (checked on headline, statement and highlight, `SIZE_WORDING` in `src/config/funds.ts`): "raised" / "raises" / "closes" / "secured" only for a first or final close; "commits" only for a commitment; a headline showing `{{size}}` must say "targeting" (target), "first close", "closes" / "raised" (final close), "hard cap" or "commits" (commitment), so "launches a $200M fund" fails for a target |
| `copy.statement` + `copy.highlight` | optional, together, and only with `context.strategy` (statement slide body) |
| `sources[] { name, url, date, type }` | as funding alerts |
| `isUpdate` + `updateReason` | a follow-up on a logged fund, e.g. first close → final close |

**Slides built:** DarkHero (label "VC movement", headline, highlight = size type in plain words: "Final close", "First close", "Target size", "Hard cap", "Commitment"; **"New CVC fund"** when a corporate VC launches a fund (target, hard cap or commitment)) → DarkStatement (only with `copy.statement`; body = stated strategy) → LightFacts (BigNumber = fund size labelled with its size type "Final close" / "First close" / "Target" / "Hard cap" / "Commitment", or **"Undisclosed"** with no number; rows Firm, Fund, Stage focus, Sector focus, Region focus, Ticket size (if stated), Close date (if stated) or Announced / Reported; chip = firm type; source line) → LightText "Analysis" (only with `context.analysis`) → Outro (tagline "New funds and capital moves for founders, tech and VC").

**Caption** (`caption.ts`, same rules as the other formats: 50–100 words, facts first, "Why it matters:", "Our read:", sources line, 5–8 curated hashtags). The first sentence matches the size type, so a target is **never** reported as raised: "has closed its €300M Fund III" (final close), "has held a first close of €120M for Fund I" (first close), "is raising Fund III, a fund targeting €300M" (target; a corporate VC "has launched <fund>, a corporate venture fund targeting $200M"), "is raising …, a fund with a hard cap of …" (hard cap), "has committed $1B to …" (commitment); "reportedly" for reported funds; "was not disclosed" with no figure. Then the close date (if stated), the firm and where it is based, the focus ("The fund backs seed and early-stage companies in AI and climate tech across Europe, with tickets of €1M–€8M"; "will back" while raising), previous fund, people, LPs (if sourced), the stated strategy. Hashtags (all from `src/config/funds.ts`, `sectors.ts` and the region tags): `#VentureCapital`, `#NewFund` → firm type (`#CorporateVC`, `#GrowthEquity`, `#PrivateEquity`, `#SovereignWealth`, `#FamilyOffice`, `#Accelerator`) → sectors → regions → fill (`#Startups`, `#TechNews`, `#Founders`, `#Investing`). Copy guard applies.

**Fund log** (`src/lib/fundLog.ts`): `data/fund-log.csv`, separate from the other logs. Columns `date, announced_date, firm, firm_type, fund, size, currency, size_type, regions, sectors, source_name, source_url, post_id, status, published_date` (`size` empty when undisclosed; `announced_date` drives the duplicate window and THE WEEK IN VC; `status` = the post's `rendered` | `published`).

**Duplicate rule:** same firm + same fund (ignoring case and punctuation) + same size type, announced within **180 days** of a logged row → fail, unless `"isUpdate": true` with an `"updateReason"`. A size-type change (first close → final close) is a valid update: it is not blocked, and the build lists the earlier post so the data file can say so.

### STARTUP SPOTLIGHT format (`src/formats/startup-spotlight/`)

A profile of one interesting technology company. It answers: what problem does it solve, what technology or business model, who founded it, where it is based, has it raised capital, which markets it serves, and why the investment community should pay attention. **It must never become advertising for the company**: company claims are attributed, superlatives are rejected, relationships are disclosed and **paid placements are not allowed at all**. Each spotlight is its own post. Same patterns as the other single-story formats: agents fill in one data file; the format builds the carousel JSON and the caption.

**Workflow**
1. Write `data/spotlights/<YYYY-MM-DD>-<company-slug>.json` (date = post date; slug = company name).
2. `npm run spotlight:build -- data/spotlights/<file>.json`: validates (incl. the hook's age, attribution and disclosure), runs the 12-month duplicate check, checks a linked funding alert against `data/funding-log.csv`, writes `content/<post-id>.json` (post id `<date>-startup-spotlight-<slug>`) and `out/<post-id>/caption.txt`. No render.
3. `npm run spotlight:post -- data/spotlights/<file>.json`: build + render + caption. Only after a successful render, a row goes into `data/spotlight-log.csv` with `status: rendered` (re-rendering replaces the row and keeps a `published` status).
4. After the post is live, `npm run log:published -- <post-id>`.

Samples (`data/spotlights/sample-<slug>.json`, `"sample": true`, fictional) log to `out/spotlight-log.sample.csv` and check funding-alert links against `data/samples/week-in-vc/funding-log.csv`: `sample-lumora-health` (funding hook, total raised, linked sample funding alert), `sample-sabkha-labs` (customer hook, no known total, disclosure).

**Data fields** (zod, `schema.ts`; unknown fields are rejected; vocabulary in `src/config/spotlight.ts`)

| Field | Rules |
|---|---|
| `company { name, website, hq, foundedYear, founders[], profileSource, employees? }` | `founders[] { name, role (≤ 30 chars), background? { text, source } }` (1–4; background = short phrase, "a former radiologist", only if a source states it: it turns on the Founders slide); `profileSource` = the source index for founding year, HQ and founders' names and roles; `employees { count, source }` optional (team size, shown on the slides only) |
| `hook { type, date, text?, highlight, source }` | **required: no hook, no spotlight.** `type`: `funding`, `launch`, `expansion`, `customer`, `partnership`, `award`; `date` within **30 days** before the post date; `text` = one factual sentence (not for `funding`: that sentence is built from `funding.lastRound`, whose date must equal `hook.date`); `highlight` = the hook in a few words for slide 1 (≤ 32 chars, no typed amounts) |
| `problem`, `solution`, `businessModel` | `{ text, source }`, short (problem ≤ 160, solution ≤ 75 (a full sentence: it is the How it works headline), business model ≤ 140 chars). **A claim whose source is the company's own must be attributed in the text** ("the company says", "according to <Company>") |
| `traction { customers?, facts[] }` | optional: `customers { names (1–6), source }` (named only by the company → "Customers named by the company include …"); `facts[]` (≤ 3, metrics / partnerships, `{ text, source }`, attributed if company-only) |
| `funding { totalRaised?, lastRound? }` | optional (leave out when nothing is disclosed); `totalRaised { amount, currency, source }` only if a source states the total (never add rounds up; it must include the last round); `lastRound { stage, amount (money or "undisclosed"), date, leadInvestors, source, fundingAlert? }`; `fundingAlert` = post id of our funding alert on the round: the build fails if it isn't in the funding log or disagrees on company, stage, amount, currency or date |
| `markets { regions, countries?, sectors, source }` | regions 1–3 (or `global` alone); countries (≤ 5) shown instead of regions when given; sectors 1–3 from `src/config/sectors.ts` |
| `context.whyWatch { headline, body }` | **required, opinion**: why investors should pay attention → "Analysis" slide + "Our read:" |
| `context.competitors { names, source }` | optional, only names a source gives as competitors ("<Source> names A and B as competitors.") |
| `disclosure { relationship, text? }` | **required.** `relationship: true` when Roads2Rome, VentureFit Lens or the channel has any relationship with the company: `text` (≤ 140 chars, names who) appears on the Outro and in the caption. `false` → no text. A text describing a paid / sponsored placement fails: **paid placements are not allowed** |
| `copy.headline` | one `[[accent]]` ("Meet {{company}}, …"); placeholders `{{company}}`, `{{totalRaised}}` (only with a stated total); no typed figures |
| `copy.statement` (+ optional `copy.highlight`) | the problem in one line (DarkStatement headline; ≤ 90 chars) |
| `sources[] { name, url, date, type }` | `type`: `company` (its own site, blog, release, founders' posts), `official` (another party's own announcement: investor, customer, partner, award organiser, registry), `media`. **At least one source that isn't the company's** |
| `isUpdate` + `updateReason` | to spotlight the same company again within 12 months |

Roads2Rome, VentureFit Lens and the channel may appear **only** in `disclosure.text`.

**Copy guard add-on.** Besides the hype words, spotlights reject **unattributed superlatives** (`SUPERLATIVES` in `src/config/copy.ts`): "leading" (incl. market-/industry-leading), "best", "first" as a claim ("the first", "first-ever", "world's first", "first company to"), "only" as a claim ("the only", "only platform"), "unique", "fastest-growing" ("world-class" is already banned). Allowed only inside an attributed quote. Plain ordinals ("its first customer") pass. Checked on every text field and the caption.

**Slides built (max 7):** DarkHero (label "Startup spotlight", headline, highlight = `hook.highlight`) → DarkStatement (headline = `copy.statement`, optional highlight, body = problem) → LightText "How it works" (`kind: "context"`; headline = solution, body = business model; facts, not analysis) → LightFacts (BigNumber = total raised to date, labelled "Raised to date", **only if a source states it; otherwise no big number and the rows start under the label**; rows Founded, HQ, Founder(s) with roles (unless there is a Founders slide), Last round "Series A · €28M · Dec 2026" (if any), "Raised to date: Not disclosed" (no stated total), Markets, Customers (if any), Team "22 employees, per the company" (if stated and there is no Founders slide); max 7 rows, otherwise the build fails; chips = sectors) → LightFacts "Founders" (**only when at least one founder background is sourced**; no big number; one row per founder "CEO | Eva Janssen, a former radiologist" (roles over 14 characters move into the value under "Co-founder"), then Team (if stated)) → LightText "Analysis" (whyWatch) → Outro (tagline "Startups worth knowing for founders, tech and VC", disclosure line when `relationship: true`).

**Caption** (`caption.ts`; **50–120 words**, profiles get slightly more room): ¶1 facts: the hook (for funding hooks the round sentence "X raised €28M in a Series A round led by Y on 2 Dec 2026."), "Founded in <year> by <role> <name> and <role> <name>, X is based in <city>, <country>." (**founders by name and role only**: backgrounds and team size are on the slides, which carry the detail; Instagram shows only the first ~125 characters before "more" anyway), funding ("It has raised €36M to date." / "It raised $3M in a seed round in April 2026; its total funding has not been disclosed." / "It has not disclosed any outside funding."); ¶2 problem, solution, business model, traction facts, customers, "It serves customers in …", competitors; ¶3 "Our read: <whyWatch>". Then "Disclosure: …" (when there is one, not counted), the sources line and 5–8 curated hashtags: `#StartupSpotlight`, `#Startups` → sectors → the last round's stage tag (`#SeriesA` …) → region startup tags → fill (`#TechNews`, `#Founders`, `#VentureCapital`, `#Innovation`).

**Spotlight log** (`src/lib/spotlightLog.ts`): `data/spotlight-log.csv`, separate from the other logs. Columns `date, company, hook_type, regions, sectors, source_name, source_url, post_id, status, published_date` (`date` = post date; source = the hook's source; `status` = the post's `rendered` | `published`).

**Duplicate rule:** the same company (ignoring case and punctuation) posted within **12 months (365 days)** of a logged spotlight → fail, unless `"isUpdate": true` with an `"updateReason"`.

### TECH PULSE format (`src/formats/tech-pulse/`)

"What is changing in technology?" A development that shapes the technology investment landscape (a regulation, policy or standard, a major platform shift, a big cost or capability change, a market-structure change), with its commercial and investment implications. **Commercial relevance and investment implications, not plain product announcements.** Each topic is its own post. Same patterns as the other single-story formats: agents fill in one data file; the format builds the carousel JSON and the caption.

**Workflow**
1. Write `data/tech-pulse/<YYYY-MM-DD>-<topic-slug>.json` (date = post date; slug = `topic.slug`, a stable topic id such as `eu-ai-act-gpai-obligations`).
2. `npm run pulse:build -- data/tech-pulse/<file>.json`: validates (incl. free-text numbers, stat sources, regulation status and its wording), runs the 30-day duplicate check, writes `content/<post-id>.json` (post id `<date>-tech-pulse-<slug>`) and `out/<post-id>/caption.txt`. No render. Prints a note when the primary sector isn't one of the brief's priority sectors.
3. `npm run pulse:post -- data/tech-pulse/<file>.json`: build + render + caption. Only after a successful render, a row goes into `data/tech-pulse-log.csv` with `status: rendered` (re-rendering replaces the row and keeps a `published` status).
4. After the post is live, `npm run log:published -- <post-id>`.

Samples (`data/tech-pulse/sample-<slug>.json`, `"sample": true`, fictional) log to `out/tech-pulse-log.sample.csv`: `sample-northbridge-ai-audit-rule` (adopted regulation with an effective date, 3 stats, stats headline), `sample-inference-price-cut` (cost shift, 4 stats).

**Numbers.** Every number lives in `keyStats` (structured, formatted in code by `lib/stats.ts`). Every text field (headline, statement, highlight, stats headline, development text, who is affected, implications, stat labels) **rejects free-text numbers**: amounts, percentages, multiples ("3x"), quantities ("18 months", "500 firms"), grouped or decimal numbers ("1,200", "3.5") and number words ("two billion"). Years, dates and digits inside names ("GPT-5", "5G", "Article 50") pass. Show a figure with `{{stat1}}` … `{{stat4}}`.

**Data fields** (zod, `schema.ts`; unknown fields are rejected; vocabulary in `src/config/techPulse.ts`)

| Field | Rules |
|---|---|
| `topic { slug, title, sectors, regions }` | `slug` = the file slug, the duplicate key; `title` ≤ 80 (the log's name for it); `sectors` 1–3 canonical, most defining first (priority: `ai`, `saas`, `cybersecurity`, `fintech`, `logistics` (supply chain), `deeptech`, `climate`, `energy`, `healthtech`, `robotics`); `regions` 1–3 or `global` alone |
| `development { type, actor, date, text, source, status?, effectiveDate? }` | `type`: `regulation`, `policy`, `standard`, `platform-shift`, `cost-shift`, `capability-shift`, `market-structure`; `actor` = who made the change; `date` = **the development's date** (not the article's), not after the post date; `text` = what changed, 1–2 factual sentences ≤ 160 chars (the statement slide body). `status` **required for regulation, policy and standards, rejected otherwise**: `proposed` (proposal, draft, consultation; a provisional agreement is still proposed), `adopted` (formally adopted / passed / published but not applying yet), `in-force` (applies now). `effectiveDate { date, source }`: when it applies, only if stated; not for proposals, required for `in-force` (on or before the post date); an adopted rule's date must be after the post date (otherwise it is in force) |
| `keyStats[]` | **2–4**: `{ value (number), kind, currency? (money only), unit? (duration only: hours, days, weeks, months, years), label (≤ 60, reads after the number: "of EU firms used AI"), source, asOf ("YYYY", "YYYY-MM" or "YYYY-MM-DD") }`. `kind`: `percent` (12 → "12%", negatives "−4%"), `money` (full amount + ISO code → "€4.2B", the money formatter), `count` ("1,200", "2.4M"), `multiple` ("3.5×"), `duration` ("18 months"). **`source` must be a primary source** (official, company or the ORIGINAL report), never media coverage of it. Tile tag = "<asOf> · <source name>" (max 48 chars: keep source names short) |
| `whoIsAffected { headline, body, source }` | facts: companies / segments affected and how (headline ≤ 75, body ≤ 160); company or regulator claims attributed |
| `implications { headline, forInvestors, forFounders }` | **analysis (opinion)** → "Analysis" slide + "Our read:". `forInvestors` / `forFounders` complete "For investors, …" / "For founders, …" (start lowercase), together under 105 characters (they share the 3-line Analysis body) |
| `copy.headline` | one `[[accent]]`; figures only as `{{stat1}}` … `{{stat4}}` |
| `copy.statement` | what changed, in one line (≤ 90; DarkStatement headline) |
| `copy.highlight` | optional slide-1 highlight (≤ 32), e.g. "New EU rule" or the sector. Default: the development type with its status ("Proposed regulation", "Adopted standard", "Policy in force", "Cost shift") |
| `copy.statsHeadline` | optional headline above the key numbers (≤ 60, max 2 lines) |
| `sources[] { name, url, date, type }` | **at least 2, at least one primary**. `type`: `official` (regulator, government, legislature, standards body), `company` (a company's own announcement), `report` (the original research report), `media` |
| `isUpdate` + `updateReason` | the same topic again within 30 days (e.g. a proposal adopted, a rule coming into force) |

**Status wording** (`STATUS_WORDING` in `src/config/techPulse.ts`, checked on headline, statement, highlight, stats headline and development text): a **proposal** never "adopts", "passes", "approves", "enacts" or is a "new rule / law / regulation / standard", and its headline or statement must say "proposed", "proposal", "draft", "plans" or "consultation"; nothing says "in force", "in effect", "took effect", "now applies" or "now law" unless the status is `in-force` (an adopted rule says when it will apply instead).

**Slides built (6):** DarkHero (label "Tech pulse", headline, highlight = `copy.highlight` or the default) → DarkStatement (headline = `copy.statement`, body = development text) → LightStatGrid "Key numbers" (optional `copy.statsHeadline`, 2–4 tiles; source line = the stats' sources) → LightText "Who is affected" (`kind: "context"`) → LightText "Analysis" (headline = implications headline, body "For investors, … For founders, …") → Outro (tagline "Technology shifts that move markets, for founders, tech and VC").

**Caption** (`caption.ts`, **50–100 words**): ¶1 facts: "On <date>, <development text>." · "Status: proposal, not yet adopted." / "Status: adopted, applies from 1 May 2028." / "Status: adopted, start date not yet set." / "Status: in force since 24 Nov 2026." (rules only) · "Key figures: 41% of large firms use AI …; €1.2B …." (numbers only from `keyStats`; stats already shown through `{{statN}}` in the text aren't repeated); ¶2 who is affected (headline + body); ¶3 "Our read: For investors, … For founders, …". Then the sources line and 5–8 curated hashtags: `#TechPulse` → each sector's first tag → the type tag (`#TechRegulation`, `#TechPolicy`, `#TechStandards`, `#MarketStructure`) → further sector tags → fill (`#TechNews`, `#VentureCapital`, `#Investing`, `#Founders`, `#TechTrends`). Copy guard applies to every text field and the caption.

**Tech pulse log** (`src/lib/techPulseLog.ts`): `data/tech-pulse-log.csv`, separate from the other logs. Columns `date, topic_slug, sector, regions, source_names, source_urls, post_id, status, published_date` (`date` = post date; `sector` = all sectors, most defining first, "; "-separated; source names and URLs = every source, "; "-separated; `status` = the post's `rendered` | `published`).

**Duplicate rule:** the same topic slug posted within **30 days** of a logged post → fail, unless `"isUpdate": true` with an `"updateReason"`.

### Formats built from our logs: THE WEEK IN VC vs MARKET SIGNAL vs INVESTOR WATCH

Three formats are built from our own logs instead of new research. **Keep them apart:**

| Format | Question it answers | Unit | Never |
|---|---|---|---|
| THE WEEK IN VC | What happened this week? | one Mon–Sun week, all rounds | a theme or an investor ranking |
| MARKET SIGNAL | Which investment theme is emerging? | one theme (a reproducible filter) over 1–6 months | a weekly round-up or an investor ranking |
| INVESTOR WATCH | Who is deploying capital? | one period (default a calendar month), optional region / sector focus | a theme claim or a weekly round-up |

**Shared data prep and rules (MARKET SIGNAL, INVESTOR WATCH):**
- **Funding log columns.** `investors` (all confirmed investors, leads first) and `one_liner` (the company's oneLiner) are written by `funding:post`; `npm run log:backfill` fills them for older rows from `data/funding/` (rows without a data file are reported). The builds refuse a log without these columns.
- **Investor names** go through `data/investor-aliases.json` (`{ "aliases": { "a16z": "Andreessen Horowitz" }, "distinct": [] }`) before every count; case, accents and punctuation are ignored. Chains (an alias pointing to another alias) are rejected. The investor watch build reports **possible variants** across the whole log (same name without "Ventures" / "Capital" / …, or one is the other's initials) for a human to resolve: same firm → add an alias, different firms → add the pair to `distinct`. Names are never merged on a guess.
- **Coverage disclaimer.** Our logs are not the whole market. Every figure from them is described as **"among rounds covered by Tech & Venture Radar"** ("among funds covered by …" on the fund-log slide): on every Light* data slide's source line, the statement body and the caption. The build fails if one is missing (`assertCoverageNotes`). Never present the log as market totals.
- **Coverage start.** The log only covers rounds announced from its first post date minus the 48-hour funding-alert scope. A MARKET SIGNAL comparison period or an INVESTOR WATCH period that starts earlier fails (`CoverageError`): its numbers would show when we started logging, not the market.
- **Reproducible.** Only log rows logged on or before the post date count, so a re-run gives the same numbers. All counts, totals, changes, shares and rankings are computed; copy and analysis reject free-text numbers.

### MARKET SIGNAL format (`src/formats/market-signal/`)

One emerging investment theme or trend (e.g. "AI for compliance is drawing more rounds"), computed from the funding log. Each theme is its own post.

**Workflow**
1. Write `data/market-signal/<YYYY-MM-DD>-<theme-slug>.json` (date = post date; slug = `theme.slug`).
2. `npm run signal:build -- data/market-signal/<file>.json`: validates, runs the 30-day duplicate check, prints the matched rounds (check them) and **"Facts for the copy and analysis"** (counts, share, total, the comparison and its direction, sector / region / stage mix, largest rounds: every claim about our data in the copy and analysis must match them), computes the figures, writes `content/<post-id>.json` (post id `<date>-market-signal-<slug>`) and `out/<post-id>/caption.txt`. No render.
3. `npm run signal:post -- …`: build + render; only then a row goes into `data/market-signal-log.csv` (`date, theme_slug, window_from, window_to, rounds, filter, post_id, status, published_date`).
4. After the post is live, `npm run log:published -- <post-id>`.

Sample: `data/market-signal/sample-ai-compliance.json` reads the fictional fixtures in `data/samples/analysis/` (funding log, FX file) and logs to `out/market-signal-log.sample.csv`.

**Data fields** (zod, `schema.ts`; unknown fields are rejected; limits in `src/config/marketSignal.ts`)

| Field | Rules |
|---|---|
| `theme { slug, title }` | `slug` = the file slug, the duplicate key; `title` ≤ 60, completes "… matched <title>" |
| `filter` | reproducible filter (`lib/roundFilter.ts`): `sectors` (any of the round's sectors), `keywords` (a word in the log's `one_liner` starting with the keyword, case-insensitive), optional `regions`, `stages`. **At least sectors or keywords.** Every dimension set must match |
| `window { from, to }` | 28–184 days, `to` not after the post date. The **comparison period** is the same number of days just before (computed) |
| `externalStat` | optional, one structured stat (as a TECH PULSE key stat) citing a **primary** source in `sources`; replaces the share tile |
| `sources[]` | external sources only (`official`, `company`, `report`, `media`); the matched rounds' sources are added from the log |
| `copy { headline, statement, highlight?, statsHeadline? }` | one `[[accent]]`; figures only as `{{count}}`, `{{total}}`, `{{change}}`, `{{share}}`, `{{previous}}`, `{{allRounds}}`. **Comparison placeholders follow the comparison rules** (`{{previous}}` only with a comparison, `{{change}}` only from a base of 10). **Direction words match the data** (`SIGNAL_WORDING`, checked on the copy and the analysis headline): "more" / "rising" / "growing" only when matching rounds rose, "fewer" / "cooling" only when they fell, neither without a comparison. **The hero says it's our coverage**: "rounds we track" (or "our coverage") in the headline or highlight; the default highlight "In rounds we track · <window>" does it. The statement slide is a fact slide: it says only what the numbers show |
| `analysis { headline, body }` | opinion → "Analysis" slide + "Our read:"; body ≤ 150; no figures |
| `isUpdate` + `updateReason` | the same theme again within 30 days |

**Computed (never typed):** matching rounds in the window (**fewer than 8 → "Not enough evidence for a signal"**; never widen the filter to pass), total (same currency exact; mixed currencies need `data/fx/<rate-date>.json` dated inside the window, total "approx. USD …"), comparison with the previous period of the same length: **fewer than 3 matching rounds there → no comparison** (current period only, no "more" / "fewer"); **3–9 → counts only** ("9 vs 3" tile, "That compares with 3 in …" in the caption, never a %); **10+ → % change**, share of all covered rounds in the window, the 5 largest example rounds (FX-ranked).

**Slides (6):** DarkHero (label "Market signal", highlight = `copy.highlight` or "In rounds we track · <window>") → DarkStatement (headline = `copy.statement`, body "Among rounds covered by Tech & Venture Radar: 9 of 24 in 1 Sep – 30 Nov 2026, up from 3 in the previous 91 days."; no comparison clause below 3 previous rounds) → LightStatGrid "Key numbers" (rounds, total, comparison ("9 vs 3" as counts, or "20% more matching rounds than the period before" from a base of 10; tag = the comparison period; no tile without a comparison, then share and external stat both fit), share or the external stat; source line = coverage line + FX) → LightRanking (largest rounds, descriptor stage · primary sector · region · month) → LightText "Analysis" → Outro (tagline "Investment themes from the rounds we track, for founders, tech and VC").

**Caption** (50–100 words): "Among rounds covered by Tech & Venture Radar, 6 of 21 announced … matched <title>, totalling …" · matching rounds in the previous period with the % change · the largest three · the external stat ("Separately, <source> reports …") · "Theme filter: …" · FX note; then "Our read:". Sources: "Tech & Venture Radar funding log", the matched rounds' sources, external sources, FX. Hashtags: `#MarketSignal`, `#VentureCapital` → filter sectors → regions → fill (`#StartupFunding`, `#TechTrends`, `#Investing`, `#Startups`, `#TechNews`). Copy guard applies.

### INVESTOR WATCH format (`src/formats/investor-watch/`)

Who is deploying capital: the most active investors in a period, computed from the funding log and the fund log. One post per period + focus.

**Workflow**
1. Optional note `data/investor-watch/<period-id>[-<focus>].json`: `analysis { headline, body }` (opinion, no figures; adds the Analysis slide) and `isUpdate` + `updateReason`.
2. `npm run investors:build -- <period> [--focus=<id>]`: `<period>` = `YYYY-MM` (default kind; the build refuses a period that hasn't ended) or `from..to` (≤ 92 days); focus = a region (`europe`, `north-america`, `middle-east`) or a sector id. Prints the most active investors, **"Facts for the analysis"** (the ranked investors' led vs participated totals, distinct rounds they backed, top sector and region with shares, funds: every claim about our data in the note's analysis must match them) and possible name variants; writes `content/<post-id>.json` (post id `<post date>-investor-watch-<period-id>[-<focus>]`, post date = the day after the period unless `--date`) and the caption. No render.
3. `npm run investors:post -- …`: build + render; then a row goes into `data/investor-watch-log.csv` (`date, period_from, period_to, focus, rounds, top_investors, post_id, status, published_date`).
4. After the post is live, `npm run log:published -- <post-id>`.

Sample: `npm run investors:build -- 2026-11 --sample` reads `data/samples/analysis/` (funding log, fund log, aliases, note) and logs to `out/investor-watch-log.sample.csv`.

**Rules** (`src/config/investorWatch.ts`)
- **Fewer than 10 rounds** in the period (after the focus filter) → fail. Skip the period; never pad it.
- **Led vs participated**: an investor in `lead_investors` led the round, one only in `investors` participated; a round counts once per investor. Both are shown.
- **Ranking**: only investors with **at least 2 rounds**, by rounds then rounds led, top 5. Tie groups (same rounds and led) are shown together or left out together; if the first group alone is longer than 5, 5 are shown alphabetically and the caption says so. Nobody with 2+ rounds → fail.
- **Where the top N invested**: the primary-sector and region mix of the distinct rounds the ranked investors backed; the slide and caption name them ("the top 4 investors"), never a bare "they".
- **Analysis vs data**: led vs joined wording in the analysis ("rather than leading", "mostly led", …) must match the ranked investors' led vs participated totals (`checkLedWording`); the rest is a self-review item.
- **New funds**: fund-log rows announced in the period (focus: the fund's regions incl. `global`, or its sectors, empty = agnostic); never ranked or totalled; at most 2 slides of 5.

**Slides (4–6):** DarkHero (label "Investor watch", "Most active investors in [[November 2026]]" / "Most active AI investors in …" / "… investors in Europe in …", highlight "Among 12 rounds we covered") → LightRanking (count ranking "4 rounds", descriptor "Led 2 · participated in 2 · AI, Deep tech") → LightText "Where the top 4 invested" (`kind: "context"`; headline "[[AI]] drew 4 of the 9 rounds backed by the top 4 investors") → LightFundList "New funds" (only with fund rows) → LightText "Analysis" (only with a note) → Outro (tagline "Who is deploying capital, for founders, tech and VC").

**Caption** (50–100 words): "Among rounds covered by Tech & Venture Radar in <period>, N in all, the most active investors were A (4 rounds, 2 led), …" · investors with 2+ rounds not shown · the sector / region mix · new funds · rounds that named no investors; optional sentences are dropped (last first) when the caption would pass 100 words. Then "Our read:". Sources: the funding log, the rounds' and funds' sources. Hashtags: `#InvestorWatch`, `#VentureCapital`, `#NewFund` (with funds) → top sectors → regions → fill. Copy guard applies.

### EVENT RADAR format (`src/formats/event-radar/`)

Upcoming tech, startup and VC events in the next 6 weeks.

**Workflow**
1. Write `data/events/<YYYY-MM-DD>-radar.json` (date = post date).
2. `npm run events:build -- data/events/<file>.json`: validates, writes `content/<date>-event-radar.json` + `caption.txt`.
3. Review, then `npm run events:post -- data/events/<file>.json`: build + render.

**Data fields** (zod, `src/formats/event-radar/schema.ts`; unknown fields are rejected)

| Field | Rules |
|---|---|
| `events[]` | **3–12** events; no duplicates (same name, ignoring case/punctuation, and start date) |
| `name` | as the organizer writes it (≤ 80 chars, max 2 lines on the slide) |
| `startDate`, `endDate` | `YYYY-MM-DD`; start **after the post date** and **within 42 days** (6 weeks); end ≥ start |
| `city`, `country`, `region` | region: `europe`, `north-america`, `middle-east`, `other` |
| `audience` | `founders`, `investors`, `tech executives`, `mixed` (chip text from `src/config/events.ts`) |
| `organizer` | required |
| `officialUrl` | **required**: the organizer's own site or registration page (goes in the link in bio) |
| `sources[] { name, url, date }` | ≥ 1; the organizer page counts |
| `verifiedOn` | date dates/city/link were checked on the organizer's site (not after the post date) |
| `intro` | optional caption intro sentence (≤ 200 chars, no figures needed: the count is computed) |

Samples: `data/events/sample-radar.json` with `"sample": true` and a `"postDate"`.

**Slides built:** DarkHero (label "Event radar", headline "[[N events]] to watch in the next six weeks", highlight = date span) → LightEventList × as many as needed (sorted by date, up to 4 per slide, pages balanced, labelled "Event radar · 1/3"; 12 events = 3 slides, so the 10-slide maximum is never reached) → Outro (sources summary "organizer websites").

**Caption:** headline line, intro, one line per event (`• Name: 14–16 Jan 2027, City`), "Official links: link in bio.", 5–8 curated hashtags from `src/config/events.ts` + region tags. Max **150 words**. The copy guard checks our own copy (headline, intro); event names are proper nouns.

### Agent skills (`.claude/skills/`)

Claude Code discovers skills here. Other agents can read the same `SKILL.md` files.

| Skill | Use |
|---|---|
| `funding-alert` | "Make today's funding alerts": scope (last 48h, Europe / North America / Middle East, tech) → search → dedupe against `data/funding-log.csv` and `data/funding/` → select up to 4 (targets, not quotas) → verify → write data files → `funding:build` + self-review checklist → `funding:post` → report produced and skipped items. Never publishes or schedules. |
| `week-in-vc` | "Make this week's Week in VC": pick the last full Mon–Sun week → check the log has ≥ 3 rounds (else skip) → fetch official FX rates (ECB) for the last business day → optional analysis note → `week:build` + self-review → `week:post` → report. |
| `event-radar` | "Make the event radar for the next 6 weeks": find events (Europe / North America / Middle East) → verify name, dates, city and registration link **on the organizer's own site** (never only a listing site) → skip unverified → write data file → `events:build` + self-review → `events:post` → report produced and skipped (with reasons) plus the official links for the bio. |
| `deal-watch` | "Make today's deal watch": scope (last 48h, tech M&A, IPOs and exits, Europe / North America / Middle East first) → search → dedupe against `data/deal-log.csv` and `data/deals/` (status changes are updates) → select up to 3 (deal size, strategic significance, notable parties) → verify (deal value, figure type and status first) → write data files → `deal:build` + self-review → `deal:post` → report produced and skipped items. Never publishes or schedules. |
| `vc-movement` | "Make today's VC movement": scope (last 48h, fund launches and closes, new CVC arms, sovereign / institutional tech commitments; Europe / North America / Middle East first) → search → dedupe against `data/fund-log.csv` and `data/funds/` (a new size type is an update) → select up to 3 (fund size, firm significance, new focus areas) → verify (size type and target vs closed first) → write data files → `fund:build` + self-review → `fund:post` → report produced and skipped items with reasons. Never publishes or schedules. |
| `startup-spotlight` | "Make a startup spotlight": pick companies with a real hook from the last 30 days (often a recent funding alert), preferring a new category, strong confirmed traction or notable founders / investors → avoid repeats (`data/spotlight-log.csv`, 12 months) → research → verify (founder names and roles, founding year and total raised first) → attribute company claims → check disclosure (paid placements: skip) → write the data file → `spotlight:build` + self-review → `spotlight:post` → report produced and skipped candidates with reasons. Never publishes or schedules. |
| `tech-pulse` | "Make today's tech pulse": developments from the last 7 days with a clear commercial or investment effect in the priority sectors (AI / GenAI, enterprise SaaS, cybersecurity, fintech, supply chain, deep tech, climate / energy, health, robotics; Europe / North America / Middle East first, global if major) → skip plain product launches → dedupe against `data/tech-pulse-log.csv` (topic slug, 30 days) → verify (regulation status: proposed vs adopted vs in force; development dates; stats from the original report) → separate facts from implications → write the data file → `pulse:build` + self-review → `pulse:post` → report produced and skipped candidates with reasons. Never publishes or schedules. |
| `market-signal` | "Make a market signal": when the log shows a theme with enough evidence → define the theme as a reproducible filter (sectors and/or oneLiner keywords, optional regions / stages, a 28–184-day window) → check the matched rounds (never bend the filter to reach 8) → optional external stat from the original source → copy without typed figures, direction words matching the data → `signal:build` + self-review → `signal:post` → report produced or skipped (not enough evidence, comparison period not covered). Never publishes or schedules. |
| `investor-watch` | "Make this month's investor watch": last complete month (or a period ≤ 92 days, optional region / sector focus) → `investors:build` → resolve reported name variants in `data/investor-aliases.json` (same firm → alias; different → `distinct`) → optional note with analysis → self-review → `investors:post` → report produced or skipped (fewer than 10 rounds, period not covered, nobody with 2+ rounds, period not over). Never publishes or schedules. |
| `verify-sources` | Shared by all formats (incl. deal, fund, startup profile, development / stats, event and FX rules). Source tiers (1 official, 2 reputable media, 3 not enough), confirmed vs reported vs skip, field-by-field checks (amount and currency never converted, announcement date not article date, only confirmed investors), conflicts, verification notes. |

`CLAUDE.md` at the repo root imports this file, so Claude Code always loads it.

### Fonts

Fonts are **local files** in `public/fonts/` (Source Serif 4 and Inter, Google's variable fonts, latin + latin-ext, SIL OFL). Rendering needs no network. `src/brand/fonts.ts` registers them. To add a subset, run `npm run fetch:fonts` and update `fonts.ts`.

Terms:
- **Canvas**: output size (`carousel`, `reel`), defined in `tokens.canvas`.
- **Format**: editorial format (FUNDING ALERT, etc.), in `src/formats/`.
- **Template**: one slide layout (`DarkHero`, `LightFacts`, …), in `src/templates/`.

---

## 5. Commands

```bash
npm install                                        # install dependencies
npm run dev                                        # open Remotion Studio (preview)
npm run typecheck                                  # TypeScript check
npm test                                           # renderer tests + format tests (tests/*.test.mts)
npm run funding:build -- data/funding/<file>.json  # funding alert: validate + build content JSON + caption (no render)
npm run funding:post -- data/funding/<file>.json   # funding alert: build + render + log
npm run deal:build -- data/deals/<file>.json       # deal watch: validate + build content JSON + caption (no render)
npm run deal:post -- data/deals/<file>.json        # deal watch: build + render + deal log
npm run fund:build -- data/funds/<file>.json       # vc movement: validate + build content JSON + caption (no render)
npm run fund:post -- data/funds/<file>.json        # vc movement: build + render + fund log
npm run spotlight:build -- data/spotlights/<file>.json  # startup spotlight: validate + build content JSON + caption (no render)
npm run spotlight:post -- data/spotlights/<file>.json   # startup spotlight: build + render + spotlight log
npm run pulse:build -- data/tech-pulse/<file>.json # tech pulse: validate + build content JSON + caption (no render)
npm run pulse:post -- data/tech-pulse/<file>.json  # tech pulse: build + render + tech pulse log
npm run signal:build -- data/market-signal/<file>.json  # market signal: validate + compute from the funding log + caption (no render)
npm run signal:post -- data/market-signal/<file>.json   # market signal: build + render + market signal log
npm run investors:build -- <YYYY-MM> [--focus=<id>]     # investor watch: compute from the funding + fund logs (no render); --sample for the fixture
npm run investors:post -- <YYYY-MM> [--focus=<id>]      # investor watch: build + render + investor watch log
npm run log:backfill                               # fill the funding log's investors / one_liner columns from data/funding/ (--check: report only)
npm run log:published -- <post-id>                 # mark a funding alert, deal, fund, spotlight, tech pulse, market signal or investor watch post as published (after posting on Instagram)
npm run week:build -- <monday>                     # week in vc: build from the funding + fund logs (no render); --sample for the fixture
npm run week:post -- <monday>                      # week in vc: build + render
npm run events:build -- data/events/<file>.json    # event radar: validate + build (no render)
npm run events:post -- data/events/<file>.json     # event radar: build + render
npm run render:post -- content/<post>.json         # render any carousel post JSON → out/<post-id>/
npm run render:backgrounds                         # re-render the background loops (rarely needed)
npx remotion still Background-TextTest-4x5 out/text-test.png  # readability check still
```

---

## 6. Working rules for agents

- **Don't change brand tokens or the rules in this file without being asked.**
- Build only the step you're asked to build. Leave later steps as placeholders.
- Keep renders deterministic: use seeded random from `src/lib/`, never `Math.random()`.
- Run `npm run typecheck` and `npm test` before you call a change done.
- Rendered posts go to `out/` (git-ignored). Never commit them. The only committed renders are the shared background loops in `public/backgrounds/`.
