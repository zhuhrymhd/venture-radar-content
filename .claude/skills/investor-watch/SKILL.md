---
name: investor-watch
description: Produce an INVESTOR WATCH carousel for Tech & Venture Radar (who is deploying capital: most active investors by rounds, led vs participated, where they invested, new funds, all computed from our funding and fund logs; check aliases, minimum data and coverage, build, review, render). Use monthly, or when asked for the most active investors, who is investing, or an investor ranking for a month, region or sector. Not for themes (market-signal) or weekly recaps (week-in-vc). Output is for human review only; never publishes.
---

# Investor watch

Who is deploying capital: the most active investors in a period (default **the last complete calendar month**), with rounds led and rounds participated in, the sector and region mix of their rounds, and new funds from the fund log. **Computed only from `data/funding-log.csv` and `data/fund-log.csv`**: no new research. Read `AGENTS.md` first ("INVESTOR WATCH format" and "Formats built from our logs").

- **INVESTOR WATCH** = who is investing. **MARKET SIGNAL** = one theme. **THE WEEK IN VC** = the weekly recap. Don't mix them.
- **Our log is not the whole market**: everything is "among rounds covered by Tech & Venture Radar" (enforced on the slides and in the caption). Never write "the most active investors in Europe" as a market fact.
- **Never publish or schedule anything to Instagram or any social platform.**

## When to run

Monthly, after the month ends. The period needs **at least 10 rounds** (after the focus filter) and must start on or after the log's coverage start; at least one investor must appear in 2 or more rounds.

## Workflow

### 1. Pick the period and focus

- Period: `YYYY-MM` (default: last complete month) or `from..to` (max 92 days). The build refuses a period that hasn't ended.
- Optional focus: a region (`europe`, `north-america`, `middle-east`) or a sector id. Use a focus only when the period has 10+ rounds in it.

### 2. Check investor names

```bash
npm run investors:build -- <period> [--focus=<id>]
```

The build prints the most active investors, **"Facts for the analysis"** (the ranked investors' led vs participated totals, how many distinct rounds they backed, the top sector and region with shares, funds) and **possible name variants** across the whole log ("Ostra Capital" / "Ostra Ventures"). For each: check the firms' own sites. Same firm → add `"variant": "Canonical Name"` to `data/investor-aliases.json`; different firms → add the pair to `"distinct"`. Never merge on a guess. Also scan the printed list for variants the heuristic can't see (e.g. "a16z").

If the log lacks the `investors` / `one_liner` columns, run `npm run log:backfill` first.

### 3. Optional note

`data/investor-watch/<period-id>[-<focus>].json`: `analysis { headline, body }` (opinion, qualitative, no figures; write it **after** reading the "Facts for the analysis" block, and make every claim about our data match it: e.g. "often joining rounds rather than leading them" only when the ranked investors participated in more rounds than they led (the build checks led vs joined wording); the Analysis slide only appears with it) and `isUpdate` + `updateReason` to post the same period and focus again. Without an analysis the caption may fall under 50 words: the build says so.

### 4. Self-review

- [ ] Rankings, led / participated counts and the mix match the log (re-count one investor by hand).
- [ ] No unresolved name variants among the ranked investors.
- [ ] Ties are handled as the build says (tie groups shown together or left out together; a cut first group is shown alphabetically and the caption says so).
- [ ] The coverage note is on every data slide and in the caption (enforced).
- [ ] The analysis is opinion, not a claim about the whole market.
- [ ] **Every claim in the analysis that refers to our data matches the computed numbers** ("Facts for the analysis"): led vs joined, which sector or region dominates, how concentrated the activity is. The build catches led vs joined wording; read the rest yourself.
- [ ] The mix slide and caption name who they describe ("the top 4 investors"), never a bare "they".

### 5. Render

```bash
npm run investors:post -- <period> [--focus=<id>]
```

Look at `contact-sheet.png`. The row goes into `data/investor-watch-log.csv`. After the post is live, `npm run log:published -- <post-id>`.

### 6. Report back

Produced (period, focus, rounds, top investors, output) or skipped with the reason (fewer than 10 rounds: N; period not covered by the log: starts <date>; no investor with 2+ rounds; period not over), plus the alias decisions made.
