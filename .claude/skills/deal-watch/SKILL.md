---
name: deal-watch
description: Produce DEAL WATCH carousels for Tech & Venture Radar end to end (major tech acquisitions, mergers, IPOs, SPAC listings and secondary sales; research, verify, write data files, build, review, render). Use when asked for deal watch, M&A news, tech acquisitions, IPOs, exits, "today's deals", or a deal post for a specific company or URL. Output is for human review only; never publishes.
---

# Deal watch

Turns recent, verified technology deals into rendered carousels plus captions in `out/<post-id>/`. Read `AGENTS.md` first (editorial rules and the "DEAL WATCH format" section): it defines every data field and rule this skill relies on. Verification follows the **verify-sources** skill, section "Deals".

**Never publish or schedule anything to Instagram or any social platform**, even if a tool for it is available. The output is for human review.

Each deal is its own post. Never combine deals, and never combine a deal with a funding alert.

## Workflow

### 1. Scope

- **Dates**: deals announced (or with a status change: completed, listed, withdrawn) in the **last 48 hours**, or the range the user gives. A single company/URL request skips the search and starts at step 5.
- **Deal types**: acquisitions, mergers, IPOs, SPAC listings, secondary sales (`acquisition`, `merger`, `ipo`, `spac`, `secondary-sale`).
- **Regions**: Europe, North America and the Middle East first. A deal counts if the acquirer, target or listing company is based there. Cross-border deals list both regions. Others (`other`) only if exceptionally significant.
- **Sectors**: technology companies only (the same sector list as funding alerts, `src/config/sectors.ts`). A tech company buying a non-tech company, or private equity buying a tech company, is in scope; non-tech deals are not.

### 2. Find candidates

Search the web, in this order of preference:
1. Official announcements: company newsrooms, press-release wires, investor-relations pages, exchange listing notices, regulator filings (SEC EDGAR 8-K / S-1 / F-1 / 425, competition authority decisions).
2. Reputable financial and tech media.
3. Regional business and startup press (Europe, Middle East).

Useful searches: `agrees to acquire <month year>`, `completes acquisition of`, `IPO priced <month year>`, `begins trading Nasdaq <date>`, `intention to float`, `secondary sale stake`, `<sector> acquisition`. Collect: parties, deal type, claimed value and what it measures, status, date, URL. Search results are leads, not facts.

### 3. Dedupe

For each candidate:
- Search `data/deal-log.csv` for the parties (case-insensitive) and `data/deals/` for a data file with the target's / company's slug.
- Already covered with the same status → skip as **duplicate**.
- Covered, but the status has changed (announced → completed, announced IPO → listed, any → withdrawn) → a valid update: set `"isUpdate": true` and an `"updateReason"` (e.g. "Deal completed on 10 Dec 2026").
- The build enforces this: same parties + same deal type within **180 days** fails without `isUpdate`.

### 4. Select

Up to **3 per day**, ranked by: deal size, strategic significance (market consolidation, a first exit of its size in a country or sector, a large buyer entering a new market), notable parties (well-known companies or investors), and region. These are **targets, not quotas**: fewer is fine. A small undisclosed acquisition is usually too weak unless the parties are notable. Never use weak or unverified news to fill a slot.

### 5. Verify

Apply **verify-sources** (section "Deals") to each selected deal. The most common mistakes:
- **Deal value**: the figure must be stated by a source for this deal. Not stated → `"value": "undisclosed"`.
- **Figure type**: price paid (`dealValue`) vs money raised in an IPO (`amountRaised`) vs `valuation`. "A $2B IPO" is usually a valuation. Read the release.
- **Status**: "agreed to acquire" is `announced`, not `completed`; an IPO that priced but isn't trading yet is not `listed`.

Anything that fails is skipped, with the reason recorded (rumour / "in talks", unverified, conflicting without an official source, out of scope). Keep the verification notes for the report.

### 6. Write the data file

`data/deals/<YYYY-MM-DD>-<slug>.json`: the date is **today** (the post date); the slug is the **target's** name (acquisition, merger) or the **company's** name (IPO, SPAC, secondary sale), slugified. Use `data/deals/sample-lumen-ledger.json` (acquisition), `sample-fjord-signal.json` (undisclosed) and `sample-corvid-pay.json` (IPO) as shape references, but never copy `"sample": true` into a real file.

Copy rules (all in AGENTS.md):
- `copy.headline`: factual, one `[[accent]]`, figures and names via `{{acquirer}}`, `{{target}}`, `{{company}}`, `{{value}}` only, no hype words. The verb matches the status ("to acquire" when announced, "completes acquisition of" when completed, "lists on" when listed). Reported deals say "reportedly". No `{{value}}` when undisclosed.
- `oneLiner` (target / company): completes "<Company> …", lowercase start, ≤ 15 words, no final period.
- `context.rationale`: the companies' stated reason, attributed ("Acme said the deal …"), with `source`. Optional.
- `context.whyItMatters`: 1–2 factual sentences backed by a listed source (`whyItMattersSource`). Otherwise it belongs in `context.analysis` or nowhere.
- `expectedClose`: only if a source states it, with its `source` index.
- `announcedDate` is when the deal was first announced. For a completed deal, add `completedDate { date, source }` only if a source states the closing date (it becomes a "Completed" row next to "Announced").
- `startupExit`: `true` only when the company being bought or listed is a startup or venture-backed private company (adds `#Exit`, `#VentureCapital`, startup region tags). Established or already-listed companies: leave it out.
- `copy.statement` + `copy.highlight`: optional, only with a rationale (it becomes the statement slide body).
- Leave optional fields out rather than guessing.

### 7. Build and self-review

```bash
npm run deal:build -- data/deals/<file>.json
```

Fix any error the build reports (it names the field). Then read `out/<post-id>/caption.txt` and `content/<post-id>.json` and check:

- [ ] Deal type and **status** match the latest source; the caption's verb says the same ("has agreed to acquire" vs "has completed the acquisition of").
- [ ] **Value** and currency exactly as stated; **figure type** right ("Deal value" / "Raised in IPO" / "Valuation" under the big number); "Undisclosed" when no figure was stated.
- [ ] Parties, HQs, exchange, ticker, dates match the sources. Expected close only if stated.
- [ ] Rationale is attributed to the companies; analysis only in `context.analysis` ("Our read:" / "Analysis" slide).
- [ ] Cross-border deals list both regions.
- [ ] No banned or hype words; caption main text 50–100 words (both enforced by the build) and reads naturally.
- [ ] Sources line lists every source; `reported` matches the evidence (media only → "reportedly").

### 8. Render

Only for deals that pass the review:

```bash
npm run deal:post -- data/deals/<file>.json
```

This renders `out/<post-id>/` (slides, cover, contact sheet, caption) and adds the row to `data/deal-log.csv` (status `rendered`). Look at `contact-sheet.png` before reporting. Do not commit unless the user asks. After the post is live, a human (or an agent asked to) runs `npm run log:published -- <post-id>`.

### 9. Report back

**Produced**

| Deal | Type · status | Value (figure type) | Region(s) | Sources | Output |
|---|---|---|---|---|---|
| Harborline / Lumen Ledger | Acquisition · Announced | $420M (deal value) | North America, Europe | Harborline press release; Baltic Tech Daily | `out/2026-12-10-deal-watch-lumen-ledger/` |

**Skipped**

| Deal | Reason |
|---|---|
| … | rumour / in talks / unverified / duplicate / out of scope / too weak / conflicting sources |

Then the verification notes for each produced post (deal format in the verify-sources skill), and anything the human reviewer should double-check.
