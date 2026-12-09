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
| 2 | `src/background/`: procedural background engine → `bg-loop.mp4` | ⏳ |
| 3 | `src/components/`: text blocks, highlight, logo, data blocks | ⏳ |
| 4 | `src/templates/`: `dark-hero`, `light-data` | ⏳ |
| 5 | `src/formats/`: FUNDING ALERT, WEEK IN VC, EVENT RADAR… | ⏳ |
| 6 | `skills/`: agent skills | ⏳ |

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
npm run render -- content/<post>.json              # placeholder: not implemented yet
npx remotion render Placeholder out/placeholder.mp4  # test render of the placeholder
```

---

## 6. Working rules for agents

- **Don't change brand tokens or the rules in this file without being asked.**
- Build only the step you're asked to build. Leave later steps as placeholders.
- Keep renders deterministic: use seeded random from `src/lib/`, never `Math.random()`.
- Run `npm run typecheck` before you call a change done.
- Rendered files go to `out/` (git-ignored). Never commit renders.
