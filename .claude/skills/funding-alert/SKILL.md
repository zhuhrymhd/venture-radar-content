---
name: funding-alert
description: Produce FUNDING ALERT carousels for Tech & Venture Radar end to end (research, verify, write data files, build, review, render). Use when asked for funding alerts, the daily funding tracker, "today's funding alerts", "funding news", or a funding alert for a specific company or URL. Output is for human review only; never publishes.
---

# Funding alert

Turns recent, verified funding rounds into rendered carousels plus captions in `out/<post-id>/`. Read `AGENTS.md` first (editorial rules and the "FUNDING ALERT format" section): it defines every data field and rule this skill relies on. Verification follows the **verify-sources** skill.

**Never publish or schedule anything to Instagram or any social platform**, even if a tool for it is available. The output is for human review.

## Workflow

### 1. Scope

- **Dates**: rounds announced in the **last 48 hours** (from today's date), or the date range the user gives. A single company/URL request skips the search and starts at step 5.
- **Regions**: Europe, North America and the Middle East first (`europe`, `north-america`, `middle-east`). Others (`other`) only if exceptionally significant.
- **Sectors**: tech companies only: AI, SaaS / enterprise software, cybersecurity, fintech, supply chain, deeptech, climate, health, robotics. Map to `src/config/sectors.ts` (e.g. supply chain → `logistics`, enterprise software → `saas`, health → `healthtech` or `biotech`, climate → `climate` or `energy`). Non-tech companies are out of scope.

### 2. Find candidates

Search the web, in this order of preference:
1. Official company and investor announcements (newsrooms, press-release wires, investor blogs).
2. Reputable tech and financial media.
3. Specialist startup publications (regional startup press for Europe and the Middle East).

Useful searches: `raises Series A <month year>`, `funding round led by <date>`, `seed round announced <region>`, `<sector> startup raises`. Collect candidates with company, claimed amount, stage, date, URL. Search results are leads, not facts.

### 3. Dedupe

For each candidate:
- Search `data/funding-log.csv` for the company (case-insensitive) and `data/funding/` for a data file with its slug.
- Already covered → skip as **duplicate**, unless there's a meaningful update (for example a round extension with new investors). Then set `"isUpdate": true` and an `"updateReason"`.
- The build also enforces this (same company + stage within 90 days fails).

### 4. Select

Up to **4 per day**, ranked by relevance: round size, region, sector, investor quality, ecosystem significance (first round of its size in a country, notable founders, strategic investors). These are **targets, not quotas**: fewer is fine. Never use weak or unverified news to fill a slot.

### 5. Verify

Apply the **verify-sources** skill to each selected round. Anything that fails is skipped, with the reason recorded (unverified, conflicting without official source, amount undisclosed, rumour). Keep the verification notes for the report.

### 6. Write the data file

`data/funding/<YYYY-MM-DD>-<company-slug>.json` where the date is **today** (the post date) and the slug is the company name slugified (`Northwind AI` → `northwind-ai`). Use `data/funding/sample-northwind-ai.json` as the shape reference, but never copy `"sample": true` into a real file.

Copy rules (all in AGENTS.md):
- `copy.headline`: factual, one `[[accent]]` phrase, figures only via `{{amount}}` (and `{{company}}`), no hype words. Reported rounds must say "reportedly". Example: `{{company}} raises [[{{amount}}]] to automate freight paperwork`.
- `company.oneLiner`: completes "<Company> …", lowercase start, ≤ 15 words, no final period.
- `context.whyItMatters`: 1–2 factual sentences backed by a listed source (`whyItMattersSource` = its index in `sources`). If no source supports it, it belongs in `context.analysis` or nowhere.
- `context.analysis`: optional, clearly opinion; it becomes the "Analysis" slide and "Our read:".
- `copy.statement` + `copy.highlight`: optional, only when there's a strong one-line framing. Short.
- Leave optional fields out rather than guessing.

### 7. Build and self-review

```bash
npm run funding:build -- data/funding/<file>.json
```

Fix any error the build reports (it names the field). Then read `out/<post-id>/caption.txt` and `content/<post-id>.json` and check:

- [ ] Every fact (amount, currency, stage, investors, date, HQ, what it does) matches the sources, word for word in meaning.
- [ ] Lead investors are only those a source says led the round.
- [ ] Analysis is only in `context.analysis` ("Our read:" / "Analysis" slide); the fact paragraph and whyItMatters contain no opinion.
- [ ] No banned or hype words (the build checks the list; also avoid unlisted hype).
- [ ] Caption main text is 50–100 words (the build enforces this) and reads naturally.
- [ ] Sources line lists every source; `status` matches the evidence (reported → "reportedly").
- [ ] Headline is factual and fits (render fails with a clear error if text is too long; shorten, never work around it).

### 8. Render

Only for alerts that pass the review:

```bash
npm run funding:post -- data/funding/<file>.json
```

This renders `out/<post-id>/` (slides, cover, contact sheet, caption) and appends the row to `data/funding-log.csv`. Look at `contact-sheet.png` before reporting. Do not commit unless the user asks.

### 9. Report back

**Produced**

| Company | Amount | Stage | Region | Sources | Output |
|---|---|---|---|---|---|
| Northwind AI | €25M | Series A | Europe | Company press release; Freight Tech Weekly | `out/2026-12-10-funding-alert-northwind-ai/` |

**Skipped**

| Company | Reason |
|---|---|
| … | unverified / duplicate / out of scope / too weak / conflicting sources |

Then the verification notes for each produced post (format in the verify-sources skill), and anything the human reviewer should double-check.
