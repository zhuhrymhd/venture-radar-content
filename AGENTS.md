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
data/funding-log.csv + data/fx/ ─ week-in-vc ─┼→ content/<post-id>.json + caption → render → out/<post-id>/
data/events/<file>.json ─ event-radar ────┘            ↓ templates (src/templates) ← components (src/components)
                                                                                   ← background loop (public/backgrounds)
funding-alert renders add a row to data/funding-log.csv, which feeds week-in-vc.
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

**Phase 1 (steps 1–7) is done.** Phase 2 = reels and static posts (not in scope yet).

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
| `BigNumber` | Hero figure from structured money: `<BigNumber money={{ amount: 25_000_000, currency: "EUR" }} label="Series A" countUp />` → "€25M". |
| `FactRows` | 2–5 label/value rows with dividers: `rows={[{ label: "Lead investor", value: "…" }]}`. |
| `RankList` | Up to 5 numbered rows: `items={[{ company, money, descriptor }]}`. |
| `Chip` / `ChipRow` | Small pill for sector or region: `<ChipRow items={["AI", "Europe"]} />`. |
| `EventList` | 1–4 event rows: date block (same month "14–16" over "JAN"; across months "29 DEC –" over "2 JAN", never "29–2 / DEC–JAN"), name (max 2 lines), city + country, audience chip: `items={[{ name, startDate, endDate, city, country, audience }]}`. |
| `SafeArea` | Wraps slide content in the safe zone (64px on carousels) and fails the render if content overflows it. |

**Accent markup.** In `Headline` (and `Body`), text inside `[[double brackets]]` is the key phrase: turquoise on dark, navy on light. Turquoise text on white fails contrast, so light slides use navy for accent text. Use one accent phrase per headline. Unbalanced brackets throw.

**Money.** Never write amounts as free text. Pass `{ amount, currency }` (full amount in major units, ISO code). `lib/money.ts` formats it consistently: €25M, $1.2B, AED 50M, £800K.

**Totals and rankings** (`lib/totals.ts`). `computeTotal(items, fx?)` sums same-currency amounts exactly (€34.5M). With mixed currencies it **requires** `fx = { base, rates, rateDate, source }` (`rates[CODE]` = value of 1 CODE in the base currency) and returns "approx. USD 1.27B". Without fx it throws, so the total can't be shown. `RankList` sorts by amount itself (mixed currencies need `fx`, too). `assertNoTypedFigures` rejects hand-typed amounts/percentages where a computed value is required.

**Overflow rule.** Text components measure themselves with the real fonts. `Headline` shrinks from 110px to 88px to fit 4 lines, and `Body` from 42px to 38px to fit 3 lines. Labels, sources, fact values and rank rows have fixed sizes and line limits. If text can't fit at the minimum size, the render **fails with an error naming the text**. Shorten the text; never work around the limit.
`SafeArea` adds a slide-level check: fixed gaps never shrink, and if the stacked content runs past the bottom of the safe zone the render fails with `SlideOverflowError` (overflow in px + the start of the slide's text) instead of squeezing.

**Motion.** Fade + 20px rise, ease-out, lines and rows staggered by 4 frames. Highlight blocks wipe in left to right, then show their text. Entrances finish within about 1.2–1.4s, then hold. All timing lives in `src/lib/motion.ts`.

**Showcases** (Studio → Components): `Components-Dark-4x5`, `Components-Light-4x5`, `Components-Light-Ranking-4x5`. **Tests:** `npm test` renders `Test-HeadlineFit` (auto-fit, accent, money, totals/fx, ranking, placeholders, carousel validation), checks that `Test-HeadlineOverflow` fails as expected, then runs `tests/*.test.mts` (funding alert: caption, copy guard, duplicates, reportedly rule, conditional slides, hashtags, log status; week in vc: <3 rounds, missing FX, mixed-currency ranking, computed figures; event radar: 6-week window, officialUrl, duplicates, pagination, caption).

### Templates (`src/templates/`)

Each template is a full 1080×1350 slide built only from components. Props are zod schemas in `schemas.ts` (strict: unknown fields are rejected, so a template can't grow extra elements). Templates also get a `SlideContext` (post id, slide index, background seed, post sources).

| Template | Background | Contents (props) |
|---|---|---|
| `DarkHero` | video | Slide 1 only. Logo, `label`, `headline` (`[[accent]]`), optional `highlight`, SwipeHint. Nothing else. |
| `DarkStatement` | video | `headline` + `highlight` (phrase on a block, subhead size) + short `body` (max 3 lines). No logo. |
| `LightFacts` | white | `label`, optional `chips` (≤3), `money` (BigNumber) + `moneyLabel`, `facts` (2–5 rows), optional `body`, `source`. |
| `LightRanking` | white | `label`, `headline` (use `{{total}}` / `{{count}}`), `items` (1–5, sorted in code), optional `fx`, `source`. The FX source is appended to the source line. |
| `LightText` | white | `label`, `kind` (`"context"` or `"analysis"`), `headline`, `body` (block centred vertically), `source` (pinned at the bottom). `kind: "analysis"` requires a label starting with "Analysis". |
| `Outro` | video | Last slide only. Logo, tagline (default from `src/config/channel.ts`), "Follow @handle" (only when `channel.handle` is set in `channel.ts`; it is `null` until the account exists, and the line is hidden), and the post's source names. Optional `tagline` override; optional `sourcesSummary` (≤ 120 chars) replaces the list of source names when it would be too long (full list stays in the post JSON). Roads2Rome / VentureFit Lens mentions are rejected. |
| `LightEventList` | white | `label`, `events` (1–4: name, startDate, endDate, city, country, audience chip text), `source`. |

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
5. After the post is live on Instagram, a human (or an agent asked to) runs `npm run log:published -- <post-id>` (`--date=YYYY-MM-DD`, default today) to set `status: published` and `published_date`.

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

**Duplicate rule** (`src/lib/fundingLog.ts`). Before building: same company (name compared without case or punctuation) + same stage, announced within **90 days** of a logged row → fail. Set `"isUpdate": true` with an `"updateReason"` for a genuine follow-up. Duplicates count rows of both statuses. The log columns are `date, announced_date, company, stage, amount, currency, lead_investors, region, sectors, source_url, source_name, post_id, status, published_date` (`status` = `rendered` | `published`; older logs without the last columns still read).

**Caption investors.** The caption names the lead investor(s) plus at most 3 others, then "and others". The LightFacts slide shows at most 3 other investors + "+ N more"; the full list stays in the data file.

### THE WEEK IN VC format (`src/formats/week-in-vc/`)

A weekly recap built **only from `data/funding-log.csv` rows announced in one Monday–Sunday week** (already verified alerts, `rendered` or `published`). **Never new research.**

**Workflow**
1. `npm run week:build -- <monday>`: reads the week's rows, checks FX, writes `content/<monday>-week-in-vc.json` and `out/<post-id>/caption.txt`. The post date is the Monday after the week.
2. Review, then `npm run week:post -- <monday>`: build + render (slides, cover, contact sheet, caption). Week posts don't write to the funding log.

**Rules**
- **Fewer than 3 rounds → the build fails.** Skip the week; never pad it.
- **FX.** If the week has more than one currency, ranking and the total need `data/fx/<rate-date>.json` (otherwise the build fails): `{ base: "USD", rateDate, source: { name, url }, rates: { EUR: 1.0841, … } }`, `rates[CODE]` = value of 1 CODE in USD, official rates (ECB euro reference rates preferred) for the **last business day of the week**. The file's rate date must be inside the week and cover every currency. The build picks the latest FX file dated inside the week (or `--fx=<path>`). Slides show **original amounts**; USD is used only for ranking and the "approx. USD" total.
- **Optional weekly note** `data/week-in-vc/<monday>.json`: `analysis { headline, body }` (opinion → "Analysis" slide + "Our read:"; typed figures are rejected) and `sectorWatch: false` to drop the sector slide.
- All counts, totals, rankings and sector/region counts are computed in code.
- **Primary sector.** Each round counts once, under its **primary sector** = the first entry of `tags.sector` in its funding alert (log column `sectors`). The ranking rows, Sector watch, caption and hashtags all use it, with the one canonical label from `src/config/sectors.ts`, so every number on the Sector watch slide can be checked against the ranking (slide 2) and the caption. Rounds outside the top 5 are named in the caption ("Also tracked: …") with their primary sector and region. When writing a funding alert, list the most defining sector first.

**Slides built:** DarkHero (label "The Week in VC", headline "This week: [[N rounds]] totalling <total>" ("totalling", never "worth", which reads like a valuation), highlight = date range) → LightRanking (top 5 by USD, original amounts, descriptor stage · sector · region; FX source on the source line) → LightText "Sector watch" (counts by primary sector and region: "AI led with 2 of 6 rounds"; "By primary sector: AI 2; 4 other sectors with 1 round each. By region: …") → LightText "Analysis" (only with a note analysis) → Outro (sources summary).

**Caption:** headline line; facts (count, range, total, the 3 largest rounds, "Also tracked" rounds outside the top 5, the same primary-sector and region line as the slide, FX note), then "Our read:" if any; **50–100 words**; "Sources:" names the original alerts' sources (log `source_name`) and the FX source; 5–8 curated hashtags (core, sectors, regions). Copy guard applies.

**Samples:** `npm run week:build -- 2026-11-30 --sample` reads `data/samples/week-in-vc/` (fictional log, FX file and note, all marked sample). Never the real log.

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
| `verify-sources` | Shared by all formats (incl. event and FX rules). Source tiers (1 official, 2 reputable media, 3 not enough), confirmed vs reported vs skip, field-by-field checks (amount and currency never converted, announcement date not article date, only confirmed investors), conflicts, verification notes. |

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
npm run log:published -- <post-id>                 # mark a funding alert as published (after posting on Instagram)
npm run week:build -- <monday>                     # week in vc: build from the funding log (no render); --sample for the fixture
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
