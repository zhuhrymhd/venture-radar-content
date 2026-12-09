# venture-radar-content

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

In Studio, open **Carousel → Post-Preview** to play the sample post (`content/sample-funding-alert.json`).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start Remotion Studio (preview) |
| `npm run typecheck` | TypeScript check |
| `npm test` | Component tests: auto-fit, overflow errors, money formatting |
| `npm run render:post -- content/<file>.json` | Render a carousel post to `out/<post-id>/` (slide MP4s, cover, contact sheet) |
| `npm run render:backgrounds` | Re-render the background loops in `public/backgrounds/` (rarely needed) |
| `npm run fetch:fonts` | Re-download the local font files (only to add a subset) |
| `npm run upgrade` | Upgrade all Remotion packages together |

Render the sample post:

```bash
npm run render:post -- content/sample-funding-alert.json
```

## Structure

```
├─ AGENTS.md              # editorial + visual rules for agents
├─ remotion.config.ts
├─ src/
│  ├─ index.ts            # Remotion entry
│  ├─ Root.tsx            # registers compositions
│  ├─ brand/
│  │  ├─ tokens.ts        # colours, fonts, type scale, spacing, sizes, safe zones
│  │  └─ fonts.ts         # loads Source Serif 4 + Inter
│  ├─ background/         # procedural background engine + BackgroundLoop
│  ├─ components/         # text + data components, showcases, tests
│  ├─ templates/          # (step 4) dark-hero, light-data
│  ├─ formats/            # (step 5) FUNDING ALERT, WEEK IN VC, EVENT RADAR…
│  └─ lib/                # helpers (random, loop, timing, colour, motion, money)
├─ content/               # one input JSON per post
├─ public/
│  ├─ backgrounds/        # rendered bg-loop-4x5.mp4 / bg-loop-9x16.mp4 (committed)
│  ├─ fonts/              # Source Serif 4 + Inter (local, OFL)
│  └─ logo/               # channel logo
├─ skills/                # (step 6) agent skills
├─ scripts/               # CLI scripts (render…)
└─ out/                   # rendered output (git-ignored)
```

Every placeholder folder has a README that explains what will go there.

## Notes

- All Remotion packages must stay on the **same exact version**. Use `npm run upgrade` rather than bumping them one by one.
- `deepNavy` (#0A1A3A) is still to be confirmed with the client.
