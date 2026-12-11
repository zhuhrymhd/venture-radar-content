# venture-radar-content

> **New here? Running the channel? Start with [docs/HOW_TO_USE.md](docs/HOW_TO_USE.md)**: a plain-English, step-by-step guide (setup, daily routine, what to type, review, posting).

Motion content pipeline for **Tech & Venture Radar**, an Instagram channel with global startup, VC and tech investment news, run by Roads2Rome.

Built with [Remotion](https://www.remotion.dev) + React + TypeScript.

**Phase 1:** video carousels (4:5, 1080×1350 @ 30fps). Reels and static posts come later.

> Agents and contributors: read [AGENTS.md](AGENTS.md) first. It holds the editorial and visual rules.

## Requirements

- Node.js 24 LTS (see `.nvmrc`)
- npm
- No internet needed to render: fonts are local files in `public/fonts/`.

## Setup

```bash
nvm use            # optional, picks Node 24 from .nvmrc
npm install
npm run dev        # opens Remotion Studio at http://localhost:3000
```

In Studio, open **Carousel → Post-Preview** to play the sample post (`content/sample-funding-alert-northwind-ai.json`).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start Remotion Studio (preview) |
| `npm run typecheck` | TypeScript check |
| `npm test` | Component tests: auto-fit, overflow errors, money formatting |
| `npm run funding:build -- data/funding/<file>.json` | Funding alert: validate data, build content JSON + caption (no render) |
| `npm run funding:post -- data/funding/<file>.json` | Funding alert: build + render + append to `data/funding-log.csv` |
| `npm run deal:build -- data/deals/<file>.json` | Deal watch: validate data, build content JSON + caption (no render) |
| `npm run deal:post -- data/deals/<file>.json` | Deal watch: build + render + append to `data/deal-log.csv` |
| `npm run log:published -- <post-id>` | Mark a rendered funding alert or deal post as published after it went live |
| `npm run render:post -- content/<file>.json` | Render a carousel post to `out/<post-id>/` (slide MP4s, cover, contact sheet) |
| `npm run render:backgrounds` | Re-render the background loops in `public/backgrounds/` (rarely needed) |
| `npm run fetch:fonts` | Re-download the local font files (only to add a subset) |
| `npm run upgrade` | Upgrade all Remotion packages together |

Render the sample post:

```bash
npm run render:post -- content/sample-funding-alert-northwind-ai.json
```

## Using the agent

Open the repo in Claude Code (it loads `AGENTS.md` via `CLAUDE.md` and finds the skills in `.claude/skills/`) and ask in plain words:

- "Make today's funding alerts": searches the last 48 hours, verifies, builds and renders up to 4 alerts, then reports what it made and what it skipped and why.
- "Make a funding alert for <company> from <url>": one alert from a given announcement.
- "Check yesterday's alerts for duplicates": compares recent data files against `data/funding-log.csv`.
- "Verify this round: <url>": source check only, with verification notes.
- "Make this week's Week in VC": recap of the last full Mon–Sun week from `data/funding-log.csv` only (needs ≥ 3 rounds), plus a "New funds this week" slide when `data/fund-log.csv` has funds that week; fetches official FX rates (ECB) for the ranking and the approx. total, builds, reviews and renders.
- "Make today's deal watch": finds major tech acquisitions, mergers, IPOs and exits from the last 48 hours (Europe, North America and the Middle East first), checks the deal value, what the figure measures and the deal status against official sources, then builds and renders up to 3 deal posts and reports what it skipped and why.
- "Make a deal watch post for <deal> from <url>": one deal post from a given announcement or filing.
- "Make today's VC movement": finds new VC funds, fund closes, new corporate VC arms and sovereign or institutional tech commitments from the last 48 hours (Europe, North America and the Middle East first), checks the size type (target vs first close vs final close) and size against official sources, then builds and renders up to 3 fund posts and reports what it skipped and why. Each fund also appears on the next Week in VC's "New funds this week" slide.
- "Make a VC movement post for <firm> <fund> from <url>": one fund post from a given announcement.
- "Make a startup spotlight": picks a technology company with a real hook from the last 30 days (often one of our recent funding alerts) that investors would find genuinely interesting, avoids companies spotlighted in the last 12 months, verifies founders, founding year and funding, attributes the company's own claims, checks for any Roads2Rome / VentureFit Lens relationship (disclosed on the post; paid placements are never made), then builds and renders the profile and reports skipped candidates with reasons.
- "Make a startup spotlight on <company>" (optionally "from <url>"): one profile of a given company.
- "Make today's tech pulse": finds one technology development from the last 7 days with a clear commercial or investment effect (a regulation, policy or standard, a platform shift, a big cost or capability change, a market-structure change; AI, SaaS, cybersecurity, fintech, supply chain, deep tech, climate / energy, health and robotics first), skips plain product launches, checks the regulation status (proposed vs adopted vs in force) and takes every number from its original source, then builds and renders the post (key numbers, who is affected, what it means for investors and founders) and reports what it skipped and why.
- "Make a tech pulse on <development>" (optionally "from <url>"): one post on a given development.
- "Make a market signal" (or "Is <theme> drawing more rounds?"): defines one investment theme as a reproducible filter on our funding log, checks there is enough evidence (8+ matching rounds, a log that also covers the comparison period), computes rounds, total, change vs the previous period and share, then builds and renders the post. Every figure is "among rounds covered by Tech & Venture Radar", never market totals.
- "Make this month's investor watch" (optionally "for Europe" / "for AI"): ranks the most active investors of the last month from our logs (rounds led vs participated, where they invested, new funds), after merging name variants via `data/investor-aliases.json`, and builds and renders the post. Needs 10+ rounds in the period.
- "Make the event radar for the next 6 weeks": finds tech, startup and VC events in Europe, North America and the Middle East, verifies each on the organizer's own site, skips the rest, renders, and reports what it made and skipped (with the official links for the bio).

Output lands in `out/<post-id>/` (slides, cover, contact sheet, caption) for human review. The agent never publishes or schedules posts.

## Structure

```
├─ AGENTS.md              # editorial + visual rules for agents (source of truth)
├─ CLAUDE.md              # imports AGENTS.md for Claude Code
├─ .claude/skills/        # agent skills: funding-alert, week-in-vc, event-radar, deal-watch, vc-movement, startup-spotlight, tech-pulse, market-signal, investor-watch, verify-sources
├─ remotion.config.ts
├─ src/
│  ├─ index.ts            # Remotion entry
│  ├─ Root.tsx            # registers compositions
│  ├─ brand/
│  │  ├─ tokens.ts        # colours, fonts, type scale, spacing, sizes, safe zones
│  │  └─ fonts.ts         # loads Source Serif 4 + Inter
│  ├─ background/         # procedural background engine + BackgroundLoop
│  ├─ components/         # text + data components, showcases, tests
│  ├─ templates/          # slide templates (DarkHero, LightFacts, …) + zod props
│  ├─ carousel/           # post JSON schema, validation, Slide/Post-Preview/ContactSheet
│  ├─ formats/            # FUNDING ALERT, THE WEEK IN VC, EVENT RADAR, DEAL WATCH, VC MOVEMENT, STARTUP SPOTLIGHT, TECH PULSE, MARKET SIGNAL, INVESTOR WATCH
│  ├─ config/             # channel, sectors, stages/regions/hashtags, banned words
│  └─ lib/                # helpers (random, motion, money, totals, copy guard, funding log…)
├─ data/                  # funding/, deals/, funds/, spotlights/, tech-pulse/, market-signal/, investor-watch/, events/, fx/, week-in-vc/, samples/, investor-aliases.json, all post logs
├─ content/               # one carousel post JSON per post (generated by the formats)
├─ tests/                 # node tests (tsx)
├─ public/
│  ├─ backgrounds/        # rendered bg-loop-4x5.mp4 / bg-loop-9x16.mp4 (committed)
│  ├─ fonts/              # Source Serif 4 + Inter (local, OFL)
│  └─ logo/               # channel logo
├─ scripts/               # CLI scripts (render:post, funding, deal, fund, spotlight, pulse, signal, investors, week, events, log, backfill, backgrounds, tests)
└─ out/                   # rendered output (git-ignored)
```

Every placeholder folder has a README that explains what will go there.

## Notes

- All Remotion packages must stay on the **same exact version**. Use `npm run upgrade` rather than bumping them one by one.
- `deepNavy` (#0A1A3A) is still to be confirmed with the client.
