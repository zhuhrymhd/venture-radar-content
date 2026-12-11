---
name: market-signal
description: Produce a MARKET SIGNAL carousel for Tech & Venture Radar (one emerging investment theme computed from our own funding log: define a reproducible theme filter, check the minimum evidence and coverage, optionally verify one external stat, build, review, render). Use when asked for a market signal, an investment theme or trend ("is X drawing more rounds?"), or "what themes are showing up in our log". Not for weekly recaps (week-in-vc) or investor rankings (investor-watch). Output is for human review only; never publishes.
---

# Market signal

One emerging investment theme (e.g. "AI for compliance is drawing more rounds"), **computed from `data/funding-log.csv`**: the rounds Tech & Venture Radar already verified and posted. Read `AGENTS.md` first ("MARKET SIGNAL format" and "Formats built from our logs").

- **MARKET SIGNAL** = one theme or trend. **INVESTOR WATCH** = who is deploying capital. **THE WEEK IN VC** = the weekly recap. Don't mix them: no investor rankings here, no weekly round-up.
- **Our log is not the whole market.** Every figure is "among rounds covered by Tech & Venture Radar" (the build puts it on the slide source lines and in the caption). Never write the theme as a market-wide fact ("AI compliance funding doubled").
- **Never publish or schedule anything to Instagram or any social platform**, even if a tool for it is available.

## When to run

When the log shows a theme with enough evidence: at least **5 matching rounds** in the window, and a log that also covers the **comparison period** (the same number of days just before the window). Our log started on 9 Dec 2026, so until it covers about two months, no signal can be built; say so instead of forcing one.

## Workflow

### 1. Find a candidate theme

Read the log (`announced_date`, `sectors`, `one_liner`, `stage`, `region`). Look for a cluster: several rounds in one sector with a shared problem or customer in their oneLiners. One theme per post.

### 2. Define the theme as a reproducible filter

In `data/market-signal/<YYYY-MM-DD>-<theme-slug>.json`:

- `filter.sectors` (any of the round's sectors) and/or `filter.keywords` (a word in the oneLiner starting with the keyword, case-insensitive; "audit" matches "audits"). At least one of the two. Optional `regions`, `stages`. Every dimension that is set must match.
- `window { from, to }`: 28–184 days, ending on or before the post date. The comparison period is computed.
- Choose keywords that describe the theme, then check the matched list the build prints: every matching round should belong, and obvious members shouldn't be missing. **Never widen or narrow the filter just to reach 5 rounds.** Not enough evidence → no post.

### 3. Optional external stat

At most one (`externalStat`, structured like a TECH PULSE key stat) from the **original** source (official body, company or original research report), per the **verify-sources** skill. It replaces the "share of covered rounds" tile. No external stat is better than one from coverage of a report.

### 4. Copy and analysis

- `copy.headline` (one `[[accent]]`), `copy.statement` (the signal in one line), optional `highlight` (default: the window), optional `statsHeadline`.
- **No typed figures** anywhere: use `{{count}}`, `{{total}}`, `{{change}}`, `{{share}}`, `{{previous}}`, `{{allRounds}}`.
- Direction words must match the computed change: "more", "rising", "growing" only when matching rounds rose (or the theme is new); "fewer", "cooling" only when they fell. The build checks it.
- `analysis { headline, body }`: opinion, qualitative, ≤ 150 characters.

### 5. Build and self-review

```bash
npm run signal:build -- data/market-signal/<file>.json
```

The build fails on: fewer than 5 matching rounds ("not enough evidence for a signal"), a comparison period the log doesn't cover, mixed currencies without an FX file dated inside the window (`data/fx/<rate-date>.json`, official rates for the window's last business day), rows without `one_liner` when keywords are used (`npm run log:backfill`), wording that contradicts the data, the 30-day duplicate rule.

Check `out/<post-id>/caption.txt` and `content/<post-id>.json`:

- [ ] Every matched round belongs to the theme (read the list the build prints).
- [ ] The headline and statement claim only what the computed numbers show, framed as our coverage; interpretation stays in the Analysis slide.
- [ ] The coverage note is on every data slide and in the caption (enforced).
- [ ] The external stat (if any) matches its original source: figure, unit, `asOf`.
- [ ] Caption 50–100 words, no hype words (enforced), reads naturally.

### 6. Render

```bash
npm run signal:post -- data/market-signal/<file>.json
```

Look at `contact-sheet.png`. The row goes into `data/market-signal-log.csv` (status `rendered`). After the post is live, `npm run log:published -- <post-id>`.

### 7. Report back

Produced (theme, filter, window, rounds, change, output) or skipped with the reason (not enough evidence: N of 5; comparison period not covered: log starts <date>; filter doesn't separate a real theme), plus anything the reviewer should double-check.
