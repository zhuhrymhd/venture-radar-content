# components/

Reusable text and data components. See AGENTS.md → "Components" for the rules and usage.

| File | What it is |
|---|---|
| `Label.tsx` | Uppercase kicker (format name). |
| `Headline.tsx` | Serif headline with `[[accent]]` markup, auto-fit (110→88px, ≤ 4 lines), optional `highlight` block. |
| `Body.tsx` | Inter paragraph, auto-fit (42→38px, ≤ 3 lines). |
| `HighlightBlock.tsx` | Turquoise block phrase with a left-to-right wipe. |
| `Logo.tsx` | Wordmark placeholder; set `LOGO_FILES` to use an image from `public/logo/`. |
| `SourceLine.tsx` | Muted source credit (required on data slides). |
| `SwipeHint.tsx` | "Swipe →" for slide 1. |
| `BigNumber.tsx` | Hero figure from `{ amount, currency }`, optional count-up. |
| `FactRows.tsx` | 2–5 label/value rows. |
| `RankList.tsx` | Up to 5 ranked rows (company, amount, descriptor), or a count ranking ("3 rounds"). |
| `FundList.tsx` | Up to 5 fund rows (not ranked). |
| `EventRow.tsx` | `EventList`: up to 4 event rows with date blocks. |
| `StatGrid.tsx` | 2–4 stat tiles: number from a structured stat (`lib/stats.ts`), label, "as of · source" tag. |
| `Chip.tsx` | Sector/region pill, plus `ChipRow`. |
| `SafeArea.tsx` | Safe-zone wrapper plus `useSafeZone` and `useContentWidth`. |
| `theme.ts` | Colour roles per theme (`dark` / `light`), all from tokens. |
| `sizes.ts` | Sizes not in the type scale, derived from tokens. |
| `text/` | `[[accent]]` parser, auto-fit (`fitLines`, which throws `TextOverflowError`), `useFit`, `LineText`. |
| `showcase/` | Preview compositions and the test compositions (`npm test`: `Test-HeadlineFit`, `Test-HeadlineOverflow`, `Test-StatGridOverflow`). |

Every component takes `theme`, `delay` and `static`. Text components wait for fonts (`useFontsLoaded`) before measuring.
