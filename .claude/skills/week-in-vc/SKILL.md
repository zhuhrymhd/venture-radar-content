---
name: week-in-vc
description: Produce THE WEEK IN VC recap carousel for Tech & Venture Radar from the funding log (pick the week, check there are enough rounds, fetch official FX rates, build, review, render). Use when asked for "this week's Week in VC", a weekly VC recap, a weekly funding roundup or the week's top rounds. Output is for human review only; never publishes.
---

# The Week in VC

A weekly recap built **only from rounds already in `data/funding-log.csv`**: alerts that were verified and rendered (or published) that week. Fund announcements already in `data/fund-log.csv` for that week (VC MOVEMENT posts) add an optional "New funds this week" slide; the build adds it by itself when there is at least one. **No new research and no new rounds**: if a round isn't in the log, it isn't in the recap. Read `AGENTS.md` first ("THE WEEK IN VC format" section). FX sources follow the **verify-sources** skill (tier 1 = official).

**Never publish or schedule anything to Instagram or any social platform**, even if a tool for it is available. The output is for human review.

## Workflow

### 1. Pick the week

- Default: the **last complete Monday–Sunday week** before today. "This week" on a Monday or Tuesday usually means the week that just ended; ask only if it's genuinely unclear.
- The week is identified by its **Monday** (`YYYY-MM-DD`). Rows count by `announced_date`, not post date.

### 2. Check the log

```bash
npm run week:build -- <monday>
```

The first line reports how many rounds the log has for that week.
- **Fewer than 3 → stop.** Report that the week is skipped and why. Never pad it with rounds from other weeks or from new research.
- Spot-check the rows (company, amount, currency, stage, region, sectors) against their data files in `data/funding/`. If a row is wrong, fix the data file and re-run `funding:post` for that alert first.

### 3. FX rates (when the week has more than one currency)

The build fails without `data/fx/<rate-date>.json`. Create it:
- **Rate date**: the **last business day of the week** (usually Friday; earlier if Friday was a holiday for the source).
- **Source**: official only, preferably the **ECB euro foreign exchange reference rates** (`https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html`, per-currency pages give the history). A central bank of the currency (Fed H.10, Bank of England, CBUAE for AED) is also fine. Never a blog, a converter site or a guess.
- **Base USD**. `rates[CODE]` = value of 1 CODE in USD. From ECB (EUR-based, "1 EUR = X CODE"): `rates.EUR = USD per EUR`; `rates.CODE = (USD per EUR) / (CODE per EUR)`. Keep 4–6 significant digits.
- Cover every currency that appears in that week's rows (the build lists missing ones).

```json
{
  "base": "USD",
  "rateDate": "2026-12-04",
  "source": { "name": "ECB euro reference rates", "url": "https://www.ecb.europa.eu/…" },
  "rates": { "EUR": 1.0841, "GBP": 1.2702, "AED": 0.2723 }
}
```

Slides keep **original amounts**; USD is used only for ranking and the "approx." total.

### 4. Optional weekly note

`data/week-in-vc/<monday>.json`, only if there is a real observation worth making:

```json
{ "analysis": { "headline": "… [[key phrase]] …", "body": "One or two sentences of opinion." } }
```

- Analysis is opinion and is labelled as such ("Analysis" slide, "Our read:" in the caption). **No figures in it**: counts, totals and shares come from code (typed figures fail the build).
- `"sectorWatch": false` drops the sector slide (rarely needed).
- Use it if the caption comes out under 50 words; the build tells you.

### 5. Build and self-review

```bash
npm run week:build -- <monday>
```

Read `out/<post-id>/caption.txt` and `content/<post-id>.json`:
- [ ] Count and total in the headline match the log rows for the week (they're computed: if they look wrong, the log is wrong).
- [ ] Ranking order makes sense in USD; original currencies are shown.
- [ ] FX source and rate date are right and official.
- [ ] Sector watch counts match the rows' sectors and regions.
- [ ] "New funds this week" (if present): every fund is a fund-log row announced that week; firm, fund, size and size type match its VC MOVEMENT data file; no total.
- [ ] Analysis (if any) is opinion, labelled, figure-free, no hype words.
- [ ] Caption 50–100 words; sources line names the original alerts' sources and the FX source.

### 6. Render

```bash
npm run week:post -- <monday>
```

Output: `out/<monday>-week-in-vc/` (slides, cover, contact sheet, caption). Look at `contact-sheet.png`. Do not commit unless asked. Commit the FX file and weekly note with the post when you are asked to commit.

### 7. Report back

- Week, number of rounds, approx. total, output folder and contact sheet path.
- FX file used (source, rate date, rates).
- Rounds in the week by rank, with original amounts.
- Anything skipped (e.g. "week skipped: only 2 rounds in the log").
