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

---

## 3. Visual rules

- **Style reference:** McKinsey's Instagram carousels.
  - Dark hero slides have a **video background**.
  - **Big serif headline** (Source Serif 4) with **one key phrase in turquoise**.
  - **Short sans-serif body** (Inter).
  - A **solid turquoise highlight block** behind one key phrase.
  - A **small logo top-left on slide 1 only**.
- **One idea per slide.** Little text. Clean, generous white space.
- **No** stock photos, **no** AI-generated imagery, **no** cluttered infographics.
- **Dark slides** use the shared background loop (`public/backgrounds/bg-loop.mp4`). **Data slides** are white.
- All colours, fonts, sizes and spacing come from `src/brand/tokens.ts`. Never hard-code brand values.
- Keep all text inside the safe zones: **64px from every edge** on carousels (reels later: 250px top and bottom).

---

## 4. How the pipeline works

_This section will be filled in as each step is built._

```
content/<post>.json  →  format (src/formats)  →  templates (src/templates)  →  render  →  out/<post>/
                                                   ↑ components (src/components)
                                                   ↑ background loop (public/backgrounds)
```

| Step | Folder | Status |
|---|---|---|
| 1 | Structure, config, docs | ✅ done |
| 2 | `src/background/`: procedural background engine → `bg-loop-4x5.mp4`, `bg-loop-9x16.mp4`; local fonts | ✅ done |
| 3 | `src/components/`: text blocks, highlight, logo, data blocks; motion in `src/lib/motion.ts` | ✅ done |
| 4 | `src/templates/`: `dark-hero`, `light-data` | ⏳ |
| 5 | `src/formats/`: FUNDING ALERT, WEEK IN VC, EVENT RADAR… | ⏳ |
| 6 | `skills/`: agent skills | ⏳ |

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
| `HighlightBlock` | Phrase on a solid turquoise block. Standalone, or via `Headline`'s `highlight` prop. |
| `Logo` | Channel wordmark, **top-left on slide 1 only**. Text placeholder; set `LOGO_FILES` in `Logo.tsx` to switch to an image in `public/logo/`. |
| `SourceLine` | `<SourceLine text="Company announcement, 9 Dec 2026" />`. **Required on every data slide.** |
| `SwipeHint` | "Swipe →" at the bottom-right of slide 1. |
| `BigNumber` | Hero figure from structured money: `<BigNumber money={{ amount: 25_000_000, currency: "EUR" }} label="Series A" countUp />` → "€25M". |
| `FactRows` | 2–5 label/value rows with dividers: `rows={[{ label: "Lead investor", value: "…" }]}`. |
| `RankList` | Up to 5 numbered rows: `items={[{ company, money, descriptor }]}`. |
| `Chip` / `ChipRow` | Small pill for sector or region: `<ChipRow items={["AI", "Europe"]} />`. |
| `SafeArea` | Wraps slide content in the safe zone (64px on carousels). |

**Accent markup.** In `Headline` (and `Body`), text inside `[[double brackets]]` is the key phrase: turquoise on dark, navy on light. Turquoise text on white fails contrast, so light slides use navy for accent text. Use one accent phrase per headline. Unbalanced brackets throw.

**Money.** Never write amounts as free text. Pass `{ amount, currency }` (full amount in major units, ISO code). `lib/money.ts` formats it consistently: €25M, $1.2B, AED 50M, £800K.

**Overflow rule.** Text components measure themselves with the real fonts. `Headline` shrinks from 110px to 88px to fit 4 lines, and `Body` from 42px to 38px to fit 3 lines. Labels, sources, fact values and rank rows have fixed sizes and line limits. If text can't fit at the minimum size, the render **fails with an error naming the text**. Shorten the text; never work around the limit.

**Motion.** Fade + 20px rise, ease-out, lines and rows staggered by 4 frames. Highlight blocks wipe in left to right, then show their text. Entrances finish within about 1.2–1.4s, then hold. All timing lives in `src/lib/motion.ts`.

**Showcases** (Studio → Components): `Components-Dark-4x5`, `Components-Light-4x5`, `Components-Light-Ranking-4x5`. **Tests:** `npm test` renders `Test-HeadlineFit` and checks that `Test-HeadlineOverflow` fails as expected.

### Fonts

Fonts are **local files** in `public/fonts/` (Source Serif 4 and Inter, Google's variable fonts, latin + latin-ext, SIL OFL). Rendering needs no network. `src/brand/fonts.ts` registers them. To add a subset, run `npm run fetch:fonts` and update `fonts.ts`.

Terms:
- **Canvas**: output size (`carousel`, `reel`), defined in `tokens.canvas`.
- **Format**: editorial format (FUNDING ALERT, etc.), in `src/formats/`.
- **Template**: one slide layout (`dark-hero`, `light-data`), in `src/templates/`.

---

## 5. Commands

```bash
npm install                                        # install dependencies
npm run dev                                        # open Remotion Studio (preview)
npm run typecheck                                  # TypeScript check
npm test                                           # component tests (auto-fit, overflow, money)
npm run render -- content/<post>.json              # placeholder: not implemented yet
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
